import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { getTenxGraphClient } from "@/lib/tenxgraph-client"
import graphReducer, { loadGraph } from "@/store/graph-slice"

import GraphCanvas, { toFlowEdges } from "./graph-canvas"

vi.mock("@/lib/tenxgraph-client", () => ({
  getTenxGraphClient: vi.fn(),
}))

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

it("shows unknown routes at the source and clears them on an older response", async () => {
  const data = {
    nodes: [
      { id: "id-a", name: "A" },
      { id: "id-b", name: "B" },
    ],
    edges: [{ id: "e1", source: "A", target: "B" }],
  }
  const graph = vi
    .fn()
    .mockResolvedValueOnce({
      data: {
        ...data,
        conditional_edges: [{ source: "A", targets_known: false }],
      },
    })
    .mockResolvedValueOnce({ data })
  vi.mocked(getTenxGraphClient).mockReturnValue({ graph })

  let state = graphReducer(undefined, { type: "init" })
  const refresh = () =>
    loadGraph({ withSchema: false })(
      (action) => {
        state = graphReducer(state, action)
      },
      () => ({ graph: state })
    )
  const canvas = () => (
    <GraphCanvas
      nodes={state.nodes}
      edges={state.edges}
      conditionalEdges={state.conditionalEdges}
      live={false}
      onSelect={vi.fn()}
    />
  )

  await refresh()
  const { rerender } = render(canvas())
  expect(
    within(screen.getByRole("button", { name: "Select A" })).getByText(
      "Conditional route"
    )
  ).toBeInTheDocument()
  expect(
    within(screen.getByRole("button", { name: "Select B" })).getByText(
      "Agent node"
    )
  ).toBeInTheDocument()
  expect(state.edges).toEqual(data.edges)

  await refresh()
  rerender(canvas())
  expect(screen.queryByText("Conditional route")).not.toBeInTheDocument()
  expect(state.conditionalEdges).toEqual([])
  expect(state.edges).toEqual(data.edges)
})
