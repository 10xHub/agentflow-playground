import { describe, expect, it } from "vitest"

import { toFlowEdges } from "./graph-canvas"

const nameToId = new Map([
  ["A", "id-a"],
  ["B", "id-b"],
])

describe("toFlowEdges", () => {
  it("keeps a normal edge and maps names to ids", () => {
    expect(
      toFlowEdges([{ id: "e1", source: "A", target: "B" }], nameToId)
    ).toEqual([{ id: "e1", from: "id-a", to: "id-b" }])
  })

  it("drops an edge with an empty target", () => {
    expect(
      toFlowEdges([{ id: "e1", source: "A", target: "" }], nameToId)
    ).toEqual([])
  })

  it("drops an edge with an unknown source", () => {
    expect(
      toFlowEdges([{ id: "e1", source: "X", target: "B" }], nameToId)
    ).toEqual([])
  })

  it("returns an empty list for undefined edges", () => {
    expect(toFlowEdges(undefined, nameToId)).toEqual([])
  })
})
