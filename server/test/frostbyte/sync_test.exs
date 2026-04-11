defmodule Frostbyte.SyncTest do
  use ExUnit.Case, async: true

  alias Frostbyte.Sync
  alias Frostbyte.Protocol.Messages.{Content, SessionState, StateBroadcast, StateChange}

  describe "new_session/1" do
    test "starts paused at position 0 with rate 1.0 and no content" do
      s = Sync.new_session(1_000)

      assert %SessionState{
               content: nil,
               paused: true,
               position_ms: 0,
               rate: 1.0,
               updated_at_server_ms: 1_000
             } = s
    end
  end

  describe "project_position/2" do
    test "paused session returns stored position regardless of now" do
      s = %SessionState{
        content: nil,
        paused: true,
        position_ms: 5_000,
        rate: 1.0,
        updated_at_server_ms: 1_000
      }

      assert Sync.project_position(s, 1_000) == 5_000
      assert Sync.project_position(s, 999_999) == 5_000
    end

    test "playing session advances by elapsed at rate 1.0" do
      s = %SessionState{
        content: nil,
        paused: false,
        position_ms: 0,
        rate: 1.0,
        updated_at_server_ms: 1_000
      }

      assert Sync.project_position(s, 1_000) == 0
      assert Sync.project_position(s, 1_500) == 500
      assert Sync.project_position(s, 11_000) == 10_000
    end

    test "playing session at rate 1.5 advances faster" do
      s = %SessionState{
        content: nil,
        paused: false,
        position_ms: 0,
        rate: 1.5,
        updated_at_server_ms: 0
      }

      assert Sync.project_position(s, 1_000) == 1_500
      assert Sync.project_position(s, 2_000) == 3_000
    end

    test "playing session at rate 0.5 advances slower" do
      s = %SessionState{
        content: nil,
        paused: false,
        position_ms: 1_000,
        rate: 0.5,
        updated_at_server_ms: 0
      }

      assert Sync.project_position(s, 2_000) == 2_000
    end

    test "clock skew (now < updated_at) returns stored position" do
      s = %SessionState{
        content: nil,
        paused: false,
        position_ms: 5_000,
        rate: 1.0,
        updated_at_server_ms: 10_000
      }

      assert Sync.project_position(s, 9_000) == 5_000
    end
  end

  describe "apply_state_change/3" do
    setup do
      s = %SessionState{
        content: nil,
        paused: false,
        position_ms: 1_000,
        rate: 1.0,
        updated_at_server_ms: 0
      }

      {:ok, session: s}
    end

    test "pause flips paused and updates position", %{session: s} do
      change = %StateChange{action: :pause, position_ms: 2_500, client_time_ms: 0}
      out = Sync.apply_state_change(s, change, 5_000)

      assert out.paused == true
      assert out.position_ms == 2_500
      assert out.updated_at_server_ms == 5_000
    end

    test "play flips paused false and updates position", %{session: s} do
      paused = %{s | paused: true}
      change = %StateChange{action: :play, position_ms: 3_000, client_time_ms: 0}
      out = Sync.apply_state_change(paused, change, 7_000)

      assert out.paused == false
      assert out.position_ms == 3_000
      assert out.updated_at_server_ms == 7_000
    end

    test "seek updates position without changing paused state", %{session: s} do
      change = %StateChange{action: :seek, position_ms: 8_888, client_time_ms: 0}
      out = Sync.apply_state_change(s, change, 9_000)

      assert out.paused == s.paused
      assert out.position_ms == 8_888
      assert out.updated_at_server_ms == 9_000
    end
  end

  describe "set_content/3" do
    test "resets position, pauses, sets content, and updates timestamp" do
      s = %SessionState{
        content: nil,
        paused: false,
        position_ms: 5_000,
        rate: 1.5,
        updated_at_server_ms: 100
      }

      content = %Content{platform: "youtube", id: "abc"}
      out = Sync.set_content(s, content, 200)

      assert out.content == content
      assert out.paused == true
      assert out.position_ms == 0
      # rate is preserved
      assert out.rate == 1.5
      assert out.updated_at_server_ms == 200
    end
  end

  describe "build_broadcast/3" do
    test "execute_at = now + lead_time" do
      s = %SessionState{
        content: nil,
        paused: true,
        position_ms: 100,
        rate: 1.0,
        updated_at_server_ms: 50
      }

      bcast = Sync.build_broadcast(s, :pause, 1_000)

      assert %StateBroadcast{
               action: :pause,
               position_ms: 100,
               rate: 1.0,
               execute_at_server_ms: 1_200,
               updated_at_server_ms: 50
             } = bcast

      assert bcast.execute_at_server_ms - 1_000 == Sync.lead_time_ms()
    end
  end

  describe "stale?/2" do
    test "older intended time is stale" do
      s = %SessionState{
        content: nil,
        paused: true,
        position_ms: 0,
        rate: 1.0,
        updated_at_server_ms: 1_000
      }

      assert Sync.stale?(s, 999) == true
      assert Sync.stale?(s, 1_000) == false
      assert Sync.stale?(s, 1_001) == false
    end
  end
end
