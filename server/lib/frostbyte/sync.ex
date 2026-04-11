defmodule Frostbyte.Sync do
  @moduledoc """
  Sync algorithm: session clock projection, state transitions, broadcast
  scheduling.

  Pure functional core. No processes, no IO. Takes state in, returns state out.
  Consumed by `Frostbyte.Rooms` which wraps it in a GenServer per room.

  All times are integer milliseconds. The session's `updated_at_server_ms`
  field is the canonical "as of when" for the stored position. To know where
  the playhead is right now, project the session forward via `project_position/2`.

  See docs/sync-algorithm.md for the full design and constants.
  """
  use Boundary, top_level?: true, deps: [Frostbyte.Protocol]

  alias Frostbyte.Protocol.Messages
  alias Frostbyte.Protocol.Messages.{Content, SessionState, StateBroadcast, StateChange}

  @lead_time_ms 200

  @doc "Constant lead time (ms) prepended to every broadcast's execute_at."
  @spec lead_time_ms() :: non_neg_integer()
  def lead_time_ms, do: @lead_time_ms

  @doc """
  Build an initial session state. No content, paused at position 0.

  `now_server_ms` is the current server wall clock at construction time.
  """
  @spec new_session(non_neg_integer()) :: SessionState.t()
  def new_session(now_server_ms) do
    %SessionState{
      content: nil,
      paused: true,
      position_ms: 0,
      rate: 1.0,
      updated_at_server_ms: now_server_ms
    }
  end

  @doc """
  Project the current playhead position given a session and the current
  server time.

  Paused sessions return the stored position unchanged. Playing sessions
  advance position by elapsed-since-update times rate. If `now_server_ms`
  is somehow earlier than the session's `updated_at_server_ms` (clock
  skew), the stored position is returned as a safe fallback.
  """
  @spec project_position(SessionState.t(), non_neg_integer()) :: non_neg_integer()
  def project_position(%SessionState{paused: true} = s, _now_server_ms), do: s.position_ms

  def project_position(%SessionState{} = s, now_server_ms)
      when now_server_ms >= s.updated_at_server_ms do
    elapsed_ms = now_server_ms - s.updated_at_server_ms
    advance = round(elapsed_ms * s.rate)
    s.position_ms + advance
  end

  def project_position(%SessionState{} = s, _now_server_ms), do: s.position_ms

  @doc """
  Apply a controller's state change to a session.

  `intended_server_time` is the server time at which the controller's
  action conceptually happened, reconstructed from their client_time and
  measured clock offset. It becomes the new `updated_at_server_ms`.
  """
  @spec apply_state_change(SessionState.t(), StateChange.t(), non_neg_integer()) ::
          SessionState.t()
  def apply_state_change(
        %SessionState{} = s,
        %StateChange{action: :pause, position_ms: pos},
        intended_server_time
      ) do
    %{s | paused: true, position_ms: pos, updated_at_server_ms: intended_server_time}
  end

  def apply_state_change(
        %SessionState{} = s,
        %StateChange{action: :play, position_ms: pos},
        intended_server_time
      ) do
    %{s | paused: false, position_ms: pos, updated_at_server_ms: intended_server_time}
  end

  def apply_state_change(
        %SessionState{} = s,
        %StateChange{action: :seek, position_ms: pos},
        intended_server_time
      ) do
    %{s | position_ms: pos, updated_at_server_ms: intended_server_time}
  end

  @doc """
  Switch a session to new content. Resets position to 0 and pauses.

  `now_server_ms` becomes the new `updated_at_server_ms`.
  """
  @spec set_content(SessionState.t(), Content.t(), non_neg_integer()) :: SessionState.t()
  def set_content(%SessionState{} = s, %Content{} = content, now_server_ms) do
    %{
      s
      | content: content,
        paused: true,
        position_ms: 0,
        updated_at_server_ms: now_server_ms
    }
  end

  @doc """
  Build a `StateBroadcast` for the given session as of `now_server_ms`.

  `execute_at_server_ms` is set to `now_server_ms + lead_time_ms()` so all
  clients can schedule the action to fire simultaneously.
  """
  @spec build_broadcast(SessionState.t(), Messages.action(), non_neg_integer()) ::
          StateBroadcast.t()
  def build_broadcast(%SessionState{} = s, action, now_server_ms) do
    %StateBroadcast{
      action: action,
      position_ms: s.position_ms,
      rate: s.rate,
      execute_at_server_ms: now_server_ms + @lead_time_ms,
      updated_at_server_ms: s.updated_at_server_ms
    }
  end

  @doc """
  Whether a candidate state change should be rejected as stale.

  A change is stale if its reconstructed `intended_server_time` is strictly
  earlier than the session's current `updated_at_server_ms`. This catches
  out-of-order events from the same controller and clock-skew oddities.
  """
  @spec stale?(SessionState.t(), non_neg_integer()) :: boolean()
  def stale?(%SessionState{updated_at_server_ms: latest}, intended_server_time) do
    intended_server_time < latest
  end
end
