# State machines

The door is one process with four interacting machines. A replacement may merge them, but it must not lose a transition.

## Door lifecycle

<!-- snippet: illustrative -->
```text
stopped
  | start
  v
starting -- no token --> idle
  | token
  v
holding the lock --> announce (restart line if the run record changed) --> polling
polling <--> busy (a prompt is streaming)
polling -- reload marker or request --> stopping
stopping = stop the agent, release the lock, exit 0
exited --> supervisor chooses a candidate and restarts
```

The restart line is the door's only unsolicited message. It reads `restart <old> on <old host> -> <new> on <new host>` and appears only when the revision or the host changed since `run.json`.

## Lock

<!-- snippet: illustrative -->
```text
free -- write (rename) --> held
held -- refresh every 3 s --> held
held -- holder exits --> free
held -- no refresh for 15 s --> stale -- write --> held
waiting -- lock free --> held
waiting -- lock live --> waiting, report the holder at most every 30 s
```

Only the holder refreshes and only the holder removes the file. A waiter that refreshes the lock it waits for never lets it go stale; a waiter that unlinks on exit deletes the holder's record.

## Request

<!-- snippet: illustrative -->
```text
written as <id>.tmp -- rename --> queued as <id>.json
queued -- start scan or fs.watch --> draining
draining -- agent idle --> applying
draining -- agent busy --> deferred to agent_settled
applying -- success --> audit line --> unlink
applying -- agent gone --> retry (file kept for the next door)
applying -- unreadable --> discard with a log line
```

The filename is the order. There is no cursor, no counter and no compaction. A crash between applying and unlinking replays the request; a name-keyed operation makes the replay a no-op.

## Session routing

<!-- snippet: illustrative -->
```text
unbound -- a message equal to the pairing code --> bound (user id, last chat)
bound -- session <n> --> switch_session(sessions[n].file) --> session.json
bound -- new <n>     --> new_session --> get_state --> set_session_name --> sessions.json --> session.json
bound -- name <n>    --> set_session_name --> sessions.json --> session.json
bound -- ordinary text --> prompt (no parsing)
```

`session.json` wins over `TELEGRAM_SESSION_ID` at start, so a session switch survives the door. The registry maps a name to a session file; a name that is not in it is answered, not created.

## Reload

<!-- snippet: illustrative -->
```text
marker file or reload request
  --> validate the tree candidate (parse it and resolve its imports; a file that does not load is skipped)
  --> stop the agent (SIGTERM the process group)
  --> release the lock
  --> exit 0
  --> supervisor: tree candidate if it loads, else the baked copy
  --> restart, read run.json, announce the restart
```

The supervisor never exits. It backs off from 1 s to 30 s and resets after a run of 60 s.
