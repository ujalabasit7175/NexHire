import { useCallback, useEffect, useState } from 'react'

/** Runs `fn` on mount / when deps change. Returns { data, error, loading, reload }. */
export default function useFetch(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)
  const reload = useCallback(
    (silent = false) => {
      if (!silent) setState((s) => ({ ...s, loading: true }))
      return run()
        .then((data) => setState({ data, error: null, loading: false }))
        .catch((error) => setState((s) => ({ ...s, error: error.message, loading: false })))
    },
    [run],
  )
  useEffect(() => { reload() }, [reload])
  return { ...state, reload }
}
