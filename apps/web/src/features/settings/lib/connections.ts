import type * as Api from "@/lib/api/generated/types.gen"

export const failing = (connections: ReadonlyArray<Api.SourceConnectionEncoded>) =>
  connections.filter((connection) => connection.state === "failing")

/** The list with `checked` in place of the connection of its kind. */
export const withChecked = (
  connections: ReadonlyArray<Api.SourceConnectionEncoded>,
  checked: Api.SourceConnectionEncoded
): Array<Api.SourceConnectionEncoded> =>
  connections.map((connection) => (connection.kind === checked.kind ? checked : connection))
