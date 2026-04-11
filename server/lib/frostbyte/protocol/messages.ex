defmodule Frostbyte.Protocol.Messages do
  @moduledoc """
  Struct definitions for every wire-protocol message in v1.

  Each struct mirrors a JSON shape from `docs/protocol.md`. Keep this file in
  sync with that document.
  """

  @type role :: :controller | :viewer
  @type action :: :play | :pause | :seek
  @type ms :: non_neg_integer()
  @type rate :: float()

  defmodule Content do
    @enforce_keys [:platform, :id]
    defstruct [:platform, :id]
    @type t :: %__MODULE__{platform: String.t(), id: String.t()}
  end

  defmodule SessionState do
    @enforce_keys [:paused, :position_ms, :rate, :updated_at_server_ms]
    defstruct [:content, :paused, :position_ms, :rate, :updated_at_server_ms]

    @type t :: %__MODULE__{
            content: Frostbyte.Protocol.Messages.Content.t() | nil,
            paused: boolean(),
            position_ms: non_neg_integer(),
            rate: float(),
            updated_at_server_ms: non_neg_integer()
          }
  end

  defmodule Peer do
    @enforce_keys [:user_id, :user_name, :role]
    defstruct [:user_id, :user_name, :role]

    @type t :: %__MODULE__{
            user_id: String.t(),
            user_name: String.t(),
            role: Frostbyte.Protocol.Messages.role()
          }
  end

  # ------- inbound (client -> server) -------

  defmodule Hello do
    @enforce_keys [:user_name, :client_time_ms, :capabilities]
    defstruct [:user_name, :client_time_ms, :capabilities]

    @type t :: %__MODULE__{
            user_name: String.t(),
            client_time_ms: non_neg_integer(),
            capabilities: [String.t()]
          }
  end

  defmodule TimeSync do
    @enforce_keys [:client_time_ms]
    defstruct [:client_time_ms]
    @type t :: %__MODULE__{client_time_ms: non_neg_integer()}
  end

  defmodule StateChange do
    @enforce_keys [:action, :position_ms, :client_time_ms]
    defstruct [:action, :position_ms, :client_time_ms]

    @type t :: %__MODULE__{
            action: Frostbyte.Protocol.Messages.action(),
            position_ms: non_neg_integer(),
            client_time_ms: non_neg_integer()
          }
  end

  defmodule SetRole do
    @enforce_keys [:user_id, :role]
    defstruct [:user_id, :role]

    @type t :: %__MODULE__{
            user_id: String.t(),
            role: Frostbyte.Protocol.Messages.role()
          }
  end

  defmodule SetContent do
    @enforce_keys [:platform, :id]
    defstruct [:platform, :id]
    @type t :: %__MODULE__{platform: String.t(), id: String.t()}
  end

  # ------- outbound (server -> client) -------

  defmodule Welcome do
    @enforce_keys [:user_id, :role, :server_time_ms, :session, :peers]
    defstruct [:user_id, :role, :server_time_ms, :session, :peers]

    @type t :: %__MODULE__{
            user_id: String.t(),
            role: Frostbyte.Protocol.Messages.role(),
            server_time_ms: non_neg_integer(),
            session: Frostbyte.Protocol.Messages.SessionState.t(),
            peers: [Frostbyte.Protocol.Messages.Peer.t()]
          }
  end

  defmodule TimeSyncReply do
    @enforce_keys [:client_time_ms, :server_time_ms]
    defstruct [:client_time_ms, :server_time_ms]

    @type t :: %__MODULE__{
            client_time_ms: non_neg_integer(),
            server_time_ms: non_neg_integer()
          }
  end

  defmodule StateBroadcast do
    @enforce_keys [
      :action,
      :position_ms,
      :rate,
      :execute_at_server_ms,
      :updated_at_server_ms
    ]
    defstruct [:action, :position_ms, :rate, :execute_at_server_ms, :updated_at_server_ms]

    @type t :: %__MODULE__{
            action: Frostbyte.Protocol.Messages.action(),
            position_ms: non_neg_integer(),
            rate: float(),
            execute_at_server_ms: non_neg_integer(),
            updated_at_server_ms: non_neg_integer()
          }
  end

  defmodule RoleChange do
    @enforce_keys [:user_id, :role]
    defstruct [:user_id, :role]

    @type t :: %__MODULE__{
            user_id: String.t(),
            role: Frostbyte.Protocol.Messages.role()
          }
  end

  defmodule ContentChange do
    @enforce_keys [:platform, :id]
    defstruct [:platform, :id]
    @type t :: %__MODULE__{platform: String.t(), id: String.t()}
  end

  defmodule Error do
    @enforce_keys [:code, :message]
    defstruct [:code, :message]

    @type code ::
            :not_controller
            | :bad_payload
            | :content_mismatch
            | :rate_limited
            | :stale_action
            | :unknown_event

    @type t :: %__MODULE__{code: code(), message: String.t()}
  end
end
