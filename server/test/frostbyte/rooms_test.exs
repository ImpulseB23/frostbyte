defmodule Frostbyte.RoomsTest do
  use ExUnit.Case, async: false

  alias Frostbyte.Rooms
  alias Frostbyte.Protocol.Messages.{Content, StateChange, Welcome}

  setup do
    code = "T" <> (:crypto.strong_rand_bytes(3) |> Base.encode16(case: :upper))

    on_exit(fn ->
      case Registry.lookup(Frostbyte.Rooms.Registry, code) do
        [{pid, _}] -> Process.exit(pid, :kill)
        [] -> :ok
      end
    end)

    {:ok, code: code}
  end

  describe "join/4" do
    test "first joiner becomes controller", %{code: code} do
      assert {:ok, %Welcome{user_id: id, role: :controller, peers: peers}} =
               Rooms.join(code, "faris", self(), now())

      assert is_binary(id)
      assert length(peers) == 1
    end

    test "second joiner becomes viewer", %{code: code} do
      {:ok, _w1} = Rooms.join(code, "faris", self(), now())
      second = spawn_link(fn -> receive_loop() end)

      assert {:ok, %Welcome{role: :viewer, peers: peers}} =
               Rooms.join(code, "jeff", second, now())

      assert length(peers) == 2
    end

    test "session state is exposed in welcome", %{code: code} do
      {:ok, %Welcome{session: session}} = Rooms.join(code, "faris", self(), now())
      assert session.paused == true
      assert session.position_ms == 0
      assert session.content == nil
    end

    test "existing peers receive a peer_joined notification", %{code: code} do
      first = self()
      {:ok, _} = Rooms.join(code, "faris", first, now())

      second = spawn_link(fn -> receive_loop() end)
      {:ok, %Welcome{user_id: second_id}} = Rooms.join(code, "jeff", second, now())

      assert_receive {:room_event, "peer_joined",
                      %{"user_id" => ^second_id, "user_name" => "jeff"}}
    end
  end

  describe "change_state/3" do
    setup %{code: code} do
      {:ok, %Welcome{user_id: ctrl_id}} = Rooms.join(code, "ctrl", self(), now())
      viewer = spawn_link(fn -> receive_loop() end)
      {:ok, %Welcome{user_id: viewer_id}} = Rooms.join(code, "view", viewer, now())
      flush_mailbox()
      {:ok, ctrl_id: ctrl_id, viewer_id: viewer_id, viewer: viewer}
    end

    test "controller pause is broadcast to all members", %{code: code, ctrl_id: ctrl_id} do
      change = %StateChange{action: :pause, position_ms: 5_000, client_time_ms: now()}
      assert :ok = Rooms.change_state(code, ctrl_id, change)

      assert_receive {:room_event, "state_broadcast",
                      %{"action" => "pause", "position_ms" => 5_000}}
    end

    test "viewer attempt is rejected", %{code: code, viewer_id: viewer_id} do
      change = %StateChange{action: :pause, position_ms: 0, client_time_ms: now()}
      assert {:error, :not_controller} = Rooms.change_state(code, viewer_id, change)
    end

    test "unknown user is rejected", %{code: code} do
      change = %StateChange{action: :pause, position_ms: 0, client_time_ms: now()}
      assert {:error, :unknown_user} = Rooms.change_state(code, "u_ghost", change)
    end
  end

  describe "set_role/4" do
    setup %{code: code} do
      {:ok, %Welcome{user_id: ctrl}} = Rooms.join(code, "a", self(), now())
      v = spawn_link(fn -> receive_loop() end)
      {:ok, %Welcome{user_id: viewer}} = Rooms.join(code, "b", v, now())
      flush_mailbox()
      {:ok, ctrl: ctrl, viewer: viewer}
    end

    test "controller can promote a viewer", %{code: code, ctrl: ctrl, viewer: viewer} do
      assert :ok = Rooms.set_role(code, ctrl, viewer, :controller)
      assert_receive {:room_event, "role_change", %{"user_id" => ^viewer, "role" => "controller"}}
    end

    test "viewer cannot promote themselves", %{code: code, viewer: viewer} do
      assert {:error, :not_controller} = Rooms.set_role(code, viewer, viewer, :controller)
    end
  end

  describe "set_content/3" do
    test "controller can set content, viewers are notified", %{code: code} do
      {:ok, %Welcome{user_id: ctrl}} = Rooms.join(code, "a", self(), now())
      v = spawn_link(fn -> receive_loop() end)
      {:ok, _} = Rooms.join(code, "b", v, now())
      flush_mailbox()

      assert :ok = Rooms.set_content(code, ctrl, %Content{platform: "youtube", id: "abc"})
      assert_receive {:room_event, "content_change", %{"platform" => "youtube", "id" => "abc"}}
    end
  end

  describe "leave/2" do
    test "removes the user and notifies remaining", %{code: code} do
      {:ok, %Welcome{user_id: ctrl}} = Rooms.join(code, "a", self(), now())
      v = spawn_link(fn -> receive_loop() end)
      {:ok, %Welcome{user_id: viewer_id}} = Rooms.join(code, "b", v, now())
      flush_mailbox()

      assert :ok = Rooms.leave(code, viewer_id)
      assert_receive {:room_event, "peer_left", %{"user_id" => ^viewer_id}}

      _ = ctrl
    end

    test "leaving is idempotent for unknown users", %{code: code} do
      {:ok, _} = Rooms.join(code, "a", self(), now())
      assert :ok = Rooms.leave(code, "u_ghost")
    end

    test "room shuts down when last member leaves", %{code: code} do
      {:ok, %Welcome{user_id: id}} = Rooms.join(code, "a", self(), now())
      [{pid, _}] = Registry.lookup(Frostbyte.Rooms.Registry, code)
      ref = Process.monitor(pid)

      :ok = Rooms.leave(code, id)
      assert_receive {:DOWN, ^ref, :process, ^pid, :normal}, 1_000
    end
  end

  describe "channel pid death triggers auto-leave" do
    test "removes member when their channel pid dies", %{code: code} do
      first = self()
      {:ok, _} = Rooms.join(code, "ctrl", first, now())

      dying = spawn(fn -> receive_loop() end)
      {:ok, %Welcome{user_id: dying_id}} = Rooms.join(code, "dies", dying, now())
      flush_mailbox()

      Process.exit(dying, :kill)
      assert_receive {:room_event, "peer_left", %{"user_id" => ^dying_id}}, 1_000
    end
  end

  defp now, do: System.system_time(:millisecond)

  defp receive_loop do
    receive do
      _ -> receive_loop()
    end
  end

  defp flush_mailbox do
    receive do
      _ -> flush_mailbox()
    after
      0 -> :ok
    end
  end
end
