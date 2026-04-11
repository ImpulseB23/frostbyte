defmodule FrostbyteWeb.RoomChannelTest do
  use FrostbyteWeb.ChannelCase, async: false

  alias FrostbyteWeb.{RoomChannel, UserSocket}

  setup do
    code = "C" <> (:crypto.strong_rand_bytes(3) |> Base.encode16(case: :upper))

    on_exit(fn ->
      case Registry.lookup(Frostbyte.Rooms.Registry, code) do
        [{pid, _}] -> Process.exit(pid, :kill)
        [] -> :ok
      end
    end)

    {:ok, code: code}
  end

  describe "join/3" do
    test "valid hello payload returns a welcome envelope", %{code: code} do
      assert {:ok, welcome, _socket} = join_room(code, "alice")

      assert %{
               "user_id" => user_id,
               "role" => "controller",
               "server_time_ms" => st,
               "session" => %{"paused" => true, "position_ms" => 0},
               "peers" => [%{"user_name" => "alice"}]
             } = welcome

      assert is_binary(user_id)
      assert is_integer(st)
    end

    test "missing fields returns error", %{code: code} do
      assert {:error, %{"code" => "bad_payload"}} =
               UserSocket
               |> socket(nil, %{})
               |> subscribe_and_join(RoomChannel, "room:" <> code, %{})
    end

    test "second joiner becomes a viewer", %{code: code} do
      {:ok, _, _} = join_room(code, "alice")
      assert {:ok, welcome, _socket} = join_room(code, "bob")
      assert welcome["role"] == "viewer"
      assert length(welcome["peers"]) == 2
    end

    test "joining a topic that is not room:<code> is rejected" do
      assert {:error, %{"code" => "bad_payload"}} =
               UserSocket
               |> socket(nil, %{})
               |> subscribe_and_join(RoomChannel, "room", hello_payload("alice"))
    end
  end

  describe "time_sync" do
    test "replies with echoed client_time and server_time", %{code: code} do
      {:ok, _, socket} = join_room(code, "alice")

      ref = push(socket, "time_sync", %{"client_time_ms" => 1_000})
      assert_reply ref, :ok, %{"client_time_ms" => 1_000, "server_time_ms" => st}
      assert is_integer(st)
    end

    test "rejects missing client_time_ms", %{code: code} do
      {:ok, _, socket} = join_room(code, "alice")

      ref = push(socket, "time_sync", %{})
      assert_reply ref, :error, %{"code" => "bad_payload"}
    end
  end

  describe "state_change" do
    test "controller pause is accepted and pushed back as state_broadcast", %{code: code} do
      {:ok, _, socket} = join_room(code, "alice")

      ref =
        push(socket, "state_change", %{
          "action" => "pause",
          "position_ms" => 5_000,
          "client_time_ms" => System.system_time(:millisecond)
        })

      assert_reply ref, :ok
      assert_push "state_broadcast", %{"action" => "pause", "position_ms" => 5_000}
    end

    test "viewer is rejected with not_controller", %{code: code} do
      {:ok, _, _ctrl_socket} = join_room(code, "alice")
      {:ok, _, viewer_socket} = join_room(code, "bob")

      ref =
        push(viewer_socket, "state_change", %{
          "action" => "pause",
          "position_ms" => 0,
          "client_time_ms" => System.system_time(:millisecond)
        })

      assert_reply ref, :error, %{"code" => "not_controller"}
    end

    test "malformed payload is rejected", %{code: code} do
      {:ok, _, socket} = join_room(code, "alice")

      ref = push(socket, "state_change", %{"action" => "nope"})
      assert_reply ref, :error, %{"code" => "bad_payload"}
    end
  end

  describe "set_role" do
    test "controller can promote a viewer", %{code: code} do
      {:ok, _, ctrl_socket} = join_room(code, "alice")
      {:ok, viewer_welcome, _viewer_socket} = join_room(code, "bob")
      viewer_id = viewer_welcome["user_id"]

      ref =
        push(ctrl_socket, "set_role", %{"user_id" => viewer_id, "role" => "controller"})

      assert_reply ref, :ok
      assert_push "role_change", %{"user_id" => ^viewer_id, "role" => "controller"}
    end

    test "viewer cannot promote themselves", %{code: code} do
      {:ok, _, _} = join_room(code, "alice")
      {:ok, viewer_welcome, viewer_socket} = join_room(code, "bob")
      viewer_id = viewer_welcome["user_id"]

      ref =
        push(viewer_socket, "set_role", %{"user_id" => viewer_id, "role" => "controller"})

      assert_reply ref, :error, %{"code" => "not_controller"}
    end
  end

  describe "set_content" do
    test "controller can set content", %{code: code} do
      {:ok, _, socket} = join_room(code, "alice")

      ref = push(socket, "set_content", %{"platform" => "youtube", "id" => "abc123"})
      assert_reply ref, :ok
      assert_push "content_change", %{"platform" => "youtube", "id" => "abc123"}
    end
  end

  describe "unknown event" do
    test "returns unknown_event error", %{code: code} do
      {:ok, _, socket} = join_room(code, "alice")

      ref = push(socket, "nope", %{})
      assert_reply ref, :error, %{"code" => "unknown_event"}
    end
  end

  # ---- helpers ----

  defp join_room(code, name) do
    UserSocket
    |> socket(nil, %{})
    |> subscribe_and_join(RoomChannel, "room:" <> code, hello_payload(name))
  end

  defp hello_payload(name) do
    %{
      "user_name" => name,
      "client_time_ms" => System.system_time(:millisecond),
      "capabilities" => ["youtube", "netflix"]
    }
  end
end
