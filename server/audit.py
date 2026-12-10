"""In-memory audit log for every state-changing API action.

Endpoints opt in with the @audited decorator instead of writing log entries by
hand, so the who/what/when/diff logic lives in one place. The actor comes from
the X-Actor request header (set by the client from the profile it shows) via a
context variable, so endpoints do not need a Request parameter.
"""
from collections import deque
from contextvars import ContextVar
from copy import deepcopy
from datetime import datetime, timezone
from functools import wraps
from itertools import count
from threading import Lock
from typing import Any, Callable, Dict, List, Optional
from urllib.parse import unquote

DEFAULT_ACTOR = "John Doe"
ACTOR_HEADER = "x-actor"
# Bounded so a long-running demo server cannot grow without limit; oldest
# entries fall off first.
MAX_ENTRIES = 5000

current_actor: ContextVar[str] = ContextVar("current_actor", default=DEFAULT_ACTOR)

_entries: deque = deque(maxlen=MAX_ENTRIES)
_ids = count(1)
_lock = Lock()

# Every (entity_type, action) pair declared by @audited, used for the filter
# dropdowns and to check that all mutating routes are covered.
known_entity_types: set = set()
known_actions: set = set()


def actor_from_header(value: Optional[str]) -> str:
    """Decode the header (URL-encoded so non-ASCII names survive HTTP) or fall back."""
    if not value:
        return DEFAULT_ACTOR
    name = unquote(value).strip()
    # Header is client-controlled: keep it short so it cannot bloat the log
    return name[:100] or DEFAULT_ACTOR


def diff(before: Optional[dict], after: Optional[dict]) -> List[dict]:
    """Field-level changes between two snapshots (one side may be None)."""
    before = before or {}
    after = after or {}
    changes = []
    for field in list(before) + [k for k in after if k not in before]:
        old, new = before.get(field), after.get(field)
        if old != new:
            changes.append({"field": field, "before": old, "after": new})
    return changes


def record(*, action: str, entity_type: str, entity_id: str, summary: str,
           before: Optional[dict] = None, after: Optional[dict] = None) -> dict:
    with _lock:
        entry = {
            "id": next(_ids),
            "timestamp": datetime.now(timezone.utc).replace(microsecond=0),
            "actor": current_actor.get(),
            "action": action,
            "entity_type": entity_type,
            "entity_id": str(entity_id),
            "summary": summary,
            "changes": diff(before, after),
        }
        _entries.append(entry)
    return entry


def audited(entity_type: str, action: str, *, summary: Callable[[Optional[dict], Optional[dict]], str],
            id_param: Optional[str] = None, lookup: Optional[Callable[[str], Optional[dict]]] = None):
    """Log a successful call of the wrapped endpoint.

    - id_param: path parameter naming the entity (update/delete). For creates the
      id is read from the returned entity instead.
    - lookup: returns the current entity for an id, or None; used for the
      "before" snapshot. The "after" snapshot is the endpoint's return value,
      except for deletes where nothing remains.
    - summary: builds a one-line description from (before, after).

    If the endpoint raises (validation, 404, 409...) nothing is logged.
    """
    known_entity_types.add(entity_type)
    known_actions.add(action)

    def decorator(fn):
        @wraps(fn)  # FastAPI reads the signature through __wrapped__
        def wrapper(*args, **kwargs):
            entity_id = kwargs.get(id_param) if id_param else None
            found = lookup(entity_id) if lookup and entity_id is not None else None
            # Copy: handlers mutate entities in place (e.g. task toggle)
            before = deepcopy(found) if found is not None else None

            result = fn(*args, **kwargs)

            after = None if action == "delete" else deepcopy(result)
            if entity_id is None and isinstance(after, dict):
                entity_id = after.get("id")
            record(action=action, entity_type=entity_type, entity_id=entity_id,
                   summary=summary(before, after), before=before, after=after)
            return result

        wrapper.__audited__ = (entity_type, action)
        return wrapper

    return decorator


def query(*, entity_type: Optional[str] = None, action: Optional[str] = None,
          start: Optional[datetime] = None, end: Optional[datetime] = None) -> List[dict]:
    """Matching entries, newest first."""
    with _lock:
        entries = list(_entries)
    result = []
    for entry in reversed(entries):
        if entity_type and entry["entity_type"] != entity_type:
            continue
        if action and entry["action"] != action:
            continue
        if start and entry["timestamp"] < start:
            continue
        if end and entry["timestamp"] > end:
            continue
        result.append(entry)
    return result


def as_utc(value: Optional[datetime]) -> Optional[datetime]:
    """Treat naive datetimes as UTC so they compare with stored timestamps."""
    if value is None or value.tzinfo is not None:
        return value
    return value.replace(tzinfo=timezone.utc)


def clear() -> None:
    """Reset the log (tests)."""
    with _lock:
        _entries.clear()
