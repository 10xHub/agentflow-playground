import { createSlice } from "@reduxjs/toolkit"

import { getTenxGraphClient } from "@/lib/tenxgraph-client"

// Real graph structure + state schema from the backend, shared by the Graph page
// and the chat Inspector's Graph tab.

const initialState = {
  info: null, // { node_count, edge_count, checkpointer, ... , state_fields }
  nodes: [], // [{ id, name }]
  edges: [], // [{ id, source, target }]
  conditionalEdges: [], // [{ source, targets_known }]
  stateSchema: null, // JSON schema object
  status: "idle", // "idle" | "loading" | "ready" | "error"
  error: null,
}

const graphSlice = createSlice({
  name: "graph",
  initialState,
  reducers: {
    graphLoading: (state) => {
      state.status = "loading"
      state.error = null
    },
    graphLoaded: (state, action) => {
      const {
        info,
        nodes,
        edges,
        conditionalEdges = [],
        stateSchema,
      } = action.payload
      state.info = info
      state.nodes = nodes
      state.edges = edges
      state.conditionalEdges = conditionalEdges
      if (stateSchema !== undefined) state.stateSchema = stateSchema
      state.status = "ready"
    },
    graphError: (state, action) => {
      state.status = "error"
      state.error = action.payload
    },
  },
})

export const { graphLoading, graphLoaded, graphError } = graphSlice.actions

// Merge info (counts/state schema) with the node/edge lists, which sit one level
// up from `info` in the response.
const normalizeGraph = (res) => {
  const data = res?.data || res || {}
  const info = data.info || {}
  return {
    info,
    nodes: data.nodes || info.nodes || [],
    edges: data.edges || info.edges || [],
    conditionalEdges: data.conditional_edges ?? [],
  }
}

// Only fetch the schema once (it's large and static) unless missing. Returns
// undefined when skipped or when the fetch fails — the pane falls back.
const fetchStateSchema = async (client, withSchema, haveSchema) => {
  if (
    !withSchema ||
    haveSchema ||
    typeof client.graphStateSchema !== "function"
  ) {
    return undefined
  }
  try {
    const schemaRes = await client.graphStateSchema()
    return schemaRes?.data || schemaRes || null
  } catch {
    return undefined // non-fatal; pane falls back
  }
}

/**
 * Fetch the live graph structure (and, on first load, the state schema) from the
 * connected backend. Safe to call repeatedly — it refreshes in place.
 */
export const loadGraph =
  ({ withSchema = true } = {}) =>
  async (dispatch, getState) => {
    let client
    try {
      client = getTenxGraphClient()
    } catch (e) {
      dispatch(graphError(e?.message || "Not connected to a backend"))
      return
    }

    dispatch(graphLoading())
    try {
      const structure = normalizeGraph(await client.graph())
      const stateSchema = await fetchStateSchema(
        client,
        withSchema,
        getState().graph.stateSchema
      )
      dispatch(graphLoaded({ ...structure, stateSchema }))
    } catch (e) {
      dispatch(graphError(e?.message || "Failed to load graph"))
    }
  }

export default graphSlice.reducer
