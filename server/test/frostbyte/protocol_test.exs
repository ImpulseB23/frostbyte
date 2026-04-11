defmodule Frostbyte.ProtocolTest do
  use ExUnit.Case, async: true

  alias Frostbyte.Protocol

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

  describe "parse_hello/1" do
    test "accepts a well-formed payload" do
      assert {:ok, %Hello{user_name: "faris", client_time_ms: 1000, capabilities: ["youtube"]}} =
               Protocol.parse_hello(%{
                 "user_name" => "faris",
                 "client_time_ms" => 1000,
                 "capabilities" => ["youtube"]
               })
    end

    test "accepts an empty capabilities list" do
      assert {:ok, %Hello{capabilities: []}} =
               Protocol.parse_hello(%{
                 "user_name" => "x",
                 "client_time_ms" => 0,
                 "capabilities" => []
               })
    end

    test "rejects missing fields" do
      assert {:error, :bad_payload} = Protocol.parse_hello(%{})
      assert {:error, :bad_payload} = Protocol.parse_hello(%{"user_name" => "f"})
    end

    test "rejects wrong types" do
      assert {:error, :bad_payload} =
               Protocol.parse_hello(%{
                 "user_name" => 123,
                 "client_time_ms" => 0,
                 "capabilities" => []
               })

      assert {:error, :bad_payload} =
               Protocol.parse_hello(%{
                 "user_name" => "f",
                 "client_time_ms" => -1,
                 "capabilities" => []
               })

      assert {:error, :bad_payload} =
               Protocol.parse_hello(%{
                 "user_name" => "f",
                 "client_time_ms" => 0,
                 "capabilities" => [1, 2]
               })
    end
  end

  describe "parse_time_sync/1" do
    test "accepts a non-negative integer" do
      assert {:ok, %TimeSync{client_time_ms: 0}} =
               Protocol.parse_time_sync(%{"client_time_ms" => 0})

      assert {:ok, %TimeSync{client_time_ms: 1_000_000}} =
               Protocol.parse_time_sync(%{"client_time_ms" => 1_000_000})
    end

    test "rejects floats and negatives" do
      assert {:error, :bad_payload} = Protocol.parse_time_sync(%{"client_time_ms" => -1})
      assert {:error, :bad_payload} = Protocol.parse_time_sync(%{"client_time_ms" => 1.5})
      assert {:error, :bad_payload} = Protocol.parse_time_sync(%{})
    end
  end

  describe "parse_state_change/1" do
    test "accepts each valid action" do
      for action <- ["play", "pause", "seek"] do
        assert {:ok, %StateChange{action: parsed}} =
                 Protocol.parse_state_change(%{
                   "action" => action,
                   "position_ms" => 0,
                   "client_time_ms" => 0
                 })

        assert parsed == String.to_atom(action)
      end
    end

    test "rejects unknown actions" do
      assert {:error, :bad_payload} =
               Protocol.parse_state_change(%{
                 "action" => "stop",
                 "position_ms" => 0,
                 "client_time_ms" => 0
               })
    end

    test "rejects negative position or time" do
      assert {:error, :bad_payload} =
               Protocol.parse_state_change(%{
                 "action" => "play",
                 "position_ms" => -1,
                 "client_time_ms" => 0
               })

      assert {:error, :bad_payload} =
               Protocol.parse_state_change(%{
                 "action" => "play",
                 "position_ms" => 0,
                 "client_time_ms" => -1
               })
    end
  end

  describe "parse_set_role/1" do
    test "accepts controller and viewer" do
      assert {:ok, %SetRole{user_id: "u_1", role: :controller}} =
               Protocol.parse_set_role(%{"user_id" => "u_1", "role" => "controller"})

      assert {:ok, %SetRole{user_id: "u_2", role: :viewer}} =
               Protocol.parse_set_role(%{"user_id" => "u_2", "role" => "viewer"})
    end

    test "rejects unknown role" do
      assert {:error, :bad_payload} =
               Protocol.parse_set_role(%{"user_id" => "u_1", "role" => "admin"})
    end
  end

  describe "parse_set_content/1" do
    test "accepts platform + id" do
      assert {:ok, %SetContent{platform: "youtube", id: "abc"}} =
               Protocol.parse_set_content(%{"platform" => "youtube", "id" => "abc"})
    end

    test "rejects missing fields" do
      assert {:error, :bad_payload} = Protocol.parse_set_content(%{"platform" => "youtube"})
    end
  end

  describe "encode/1" do
    test "Welcome with content" do
      msg = %Welcome{
        user_id: "u_1",
        role: :controller,
        server_time_ms: 1_000,
        session: %SessionState{
          content: %Content{platform: "youtube", id: "abc"},
          paused: true,
          position_ms: 0,
          rate: 1.0,
          updated_at_server_ms: 999
        },
        peers: [%Peer{user_id: "u_1", user_name: "faris", role: :controller}]
      }

      assert Protocol.encode(msg) == %{
               "user_id" => "u_1",
               "role" => "controller",
               "server_time_ms" => 1_000,
               "session" => %{
                 "content" => %{"platform" => "youtube", "id" => "abc"},
                 "paused" => true,
                 "position_ms" => 0,
                 "rate" => 1.0,
                 "updated_at_server_ms" => 999
               },
               "peers" => [
                 %{"user_id" => "u_1", "user_name" => "faris", "role" => "controller"}
               ]
             }
    end

    test "Welcome with no content" do
      msg = %Welcome{
        user_id: "u_1",
        role: :viewer,
        server_time_ms: 0,
        session: %SessionState{
          content: nil,
          paused: true,
          position_ms: 0,
          rate: 1.0,
          updated_at_server_ms: 0
        },
        peers: []
      }

      encoded = Protocol.encode(msg)
      assert encoded["session"]["content"] == nil
      assert encoded["peers"] == []
    end

    test "TimeSyncReply" do
      assert Protocol.encode(%TimeSyncReply{client_time_ms: 1, server_time_ms: 2}) == %{
               "client_time_ms" => 1,
               "server_time_ms" => 2
             }
    end

    test "StateBroadcast" do
      msg = %StateBroadcast{
        action: :pause,
        position_ms: 48_230,
        rate: 1.0,
        execute_at_server_ms: 1_000_200,
        updated_at_server_ms: 1_000_045
      }

      assert Protocol.encode(msg) == %{
               "action" => "pause",
               "position_ms" => 48_230,
               "rate" => 1.0,
               "execute_at_server_ms" => 1_000_200,
               "updated_at_server_ms" => 1_000_045
             }
    end

    test "RoleChange" do
      assert Protocol.encode(%RoleChange{user_id: "u_1", role: :controller}) == %{
               "user_id" => "u_1",
               "role" => "controller"
             }
    end

    test "ContentChange" do
      assert Protocol.encode(%ContentChange{platform: "netflix", id: "81123"}) == %{
               "platform" => "netflix",
               "id" => "81123"
             }
    end

    test "Error" do
      assert Protocol.encode(%Error{code: :not_controller, message: "nope"}) == %{
               "code" => "not_controller",
               "message" => "nope"
             }
    end
  end

  describe "encoded shapes are JSON-serializable" do
    test "round trips through Jason without atoms" do
      msg = %Welcome{
        user_id: "u_1",
        role: :controller,
        server_time_ms: 1_000,
        session: %SessionState{
          content: %Content{platform: "youtube", id: "abc"},
          paused: false,
          position_ms: 5_000,
          rate: 1.25,
          updated_at_server_ms: 800
        },
        peers: [%Peer{user_id: "u_1", user_name: "faris", role: :controller}]
      }

      json = msg |> Protocol.encode() |> Jason.encode!()
      decoded = Jason.decode!(json)

      assert decoded["role"] == "controller"
      assert decoded["session"]["rate"] == 1.25
      assert decoded["session"]["content"]["platform"] == "youtube"
    end
  end
end
