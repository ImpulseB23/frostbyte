defmodule Frostbyte.Protocol do
  @moduledoc """
  Wire protocol for client/server sync messages.

  Pure encoding and decoding. No side effects, no state, no IO.
  See docs/protocol.md for the full v1 spec.

  Inbound shapes are decoded from JSON-as-map into structs via `parse_*`
  functions, each returning `{:ok, struct}` or `{:error, code}`. Outbound
  structs are converted back to JSON-ready maps via `encode/1`.
  """
  use Boundary,
    top_level?: true,
    deps: [],
    exports: [
      Messages,
      Messages.Content,
      Messages.ContentChange,
      Messages.Error,
      Messages.Hello,
      Messages.Peer,
      Messages.RoleChange,
      Messages.SessionState,
      Messages.SetContent,
      Messages.SetRole,
      Messages.StateBroadcast,
      Messages.StateChange,
      Messages.TimeSync,
      Messages.TimeSyncReply,
      Messages.Welcome
    ]

  alias Frostbyte.Protocol.Messages

  alias Frostbyte.Protocol.Messages.{
    Content,
    ContentChange,
    Error,
    Hello,
    Peer,
    RoleChange,
    SessionState,
    SetContent,
    SetRole,
    StateBroadcast,
    StateChange,
    TimeSync,
    TimeSyncReply,
    Welcome
  }

  @type parse_error :: Messages.Error.code()

  # ----- inbound parsers -----

  @spec parse_hello(map()) :: {:ok, Hello.t()} | {:error, parse_error()}
  def parse_hello(%{
        "user_name" => name,
        "client_time_ms" => ts,
        "capabilities" => caps
      })
      when is_binary(name) and is_integer(ts) and ts >= 0 and is_list(caps) do
    if Enum.all?(caps, &is_binary/1) do
      {:ok, %Hello{user_name: name, client_time_ms: ts, capabilities: caps}}
    else
      {:error, :bad_payload}
    end
  end

  def parse_hello(_), do: {:error, :bad_payload}

  @spec parse_time_sync(map()) :: {:ok, TimeSync.t()} | {:error, parse_error()}
  def parse_time_sync(%{"client_time_ms" => ts}) when is_integer(ts) and ts >= 0 do
    {:ok, %TimeSync{client_time_ms: ts}}
  end

  def parse_time_sync(_), do: {:error, :bad_payload}

  @spec parse_state_change(map()) :: {:ok, StateChange.t()} | {:error, parse_error()}
  def parse_state_change(%{
        "action" => action,
        "position_ms" => pos,
        "client_time_ms" => ts
      })
      when is_integer(pos) and pos >= 0 and is_integer(ts) and ts >= 0 do
    case decode_action(action) do
      {:ok, a} -> {:ok, %StateChange{action: a, position_ms: pos, client_time_ms: ts}}
      :error -> {:error, :bad_payload}
    end
  end

  def parse_state_change(_), do: {:error, :bad_payload}

  @spec parse_set_role(map()) :: {:ok, SetRole.t()} | {:error, parse_error()}
  def parse_set_role(%{"user_id" => id, "role" => role}) when is_binary(id) do
    case decode_role(role) do
      {:ok, r} -> {:ok, %SetRole{user_id: id, role: r}}
      :error -> {:error, :bad_payload}
    end
  end

  def parse_set_role(_), do: {:error, :bad_payload}

  @spec parse_set_content(map()) :: {:ok, SetContent.t()} | {:error, parse_error()}
  def parse_set_content(%{"platform" => p, "id" => id}) when is_binary(p) and is_binary(id) do
    {:ok, %SetContent{platform: p, id: id}}
  end

  def parse_set_content(_), do: {:error, :bad_payload}

  # ----- outbound encoders -----

  @spec encode(struct()) :: map()
  def encode(%Welcome{} = w) do
    %{
      "user_id" => w.user_id,
      "role" => encode_role(w.role),
      "server_time_ms" => w.server_time_ms,
      "session" => encode_session(w.session),
      "peers" => Enum.map(w.peers, &encode_peer/1)
    }
  end

  def encode(%TimeSyncReply{} = r) do
    %{
      "client_time_ms" => r.client_time_ms,
      "server_time_ms" => r.server_time_ms
    }
  end

  def encode(%StateBroadcast{} = b) do
    %{
      "action" => encode_action(b.action),
      "position_ms" => b.position_ms,
      "rate" => b.rate,
      "execute_at_server_ms" => b.execute_at_server_ms,
      "updated_at_server_ms" => b.updated_at_server_ms
    }
  end

  def encode(%RoleChange{} = r) do
    %{"user_id" => r.user_id, "role" => encode_role(r.role)}
  end

  def encode(%ContentChange{} = c) do
    %{"platform" => c.platform, "id" => c.id}
  end

  def encode(%Error{} = e) do
    %{"code" => Atom.to_string(e.code), "message" => e.message}
  end

  # ----- private helpers -----

  defp encode_session(%SessionState{} = s) do
    %{
      "content" => encode_content_or_nil(s.content),
      "paused" => s.paused,
      "position_ms" => s.position_ms,
      "rate" => s.rate,
      "updated_at_server_ms" => s.updated_at_server_ms
    }
  end

  defp encode_content_or_nil(nil), do: nil

  defp encode_content_or_nil(%Content{platform: p, id: id}) do
    %{"platform" => p, "id" => id}
  end

  defp encode_peer(%Peer{} = p) do
    %{
      "user_id" => p.user_id,
      "user_name" => p.user_name,
      "role" => encode_role(p.role)
    }
  end

  defp decode_action("play"), do: {:ok, :play}
  defp decode_action("pause"), do: {:ok, :pause}
  defp decode_action("seek"), do: {:ok, :seek}
  defp decode_action(_), do: :error

  defp encode_action(:play), do: "play"
  defp encode_action(:pause), do: "pause"
  defp encode_action(:seek), do: "seek"

  defp decode_role("controller"), do: {:ok, :controller}
  defp decode_role("viewer"), do: {:ok, :viewer}
  defp decode_role(_), do: :error

  defp encode_role(:controller), do: "controller"
  defp encode_role(:viewer), do: "viewer"
end
