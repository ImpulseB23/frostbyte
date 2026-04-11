defmodule FrostbyteWeb.Router do
  use FrostbyteWeb, :router

  pipeline :api do
    plug :accepts, ["json"]
  end

  scope "/api", FrostbyteWeb do
    pipe_through :api
  end
end
