import { useCallback, useEffect } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router-dom'

const leaveGameMessage = 'Leave this game? Your current progress will be lost.'

export function useGameNavigationGuard(active: boolean) {
  const shouldBlock = useCallback(() => active, [active])
  const blocker = useBlocker(shouldBlock)

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm(leaveGameMessage)) blocker.proceed()
    else blocker.reset()
  }, [blocker])

  useBeforeUnload(
    useCallback(
      (event) => {
        if (!active) return
        event.preventDefault()
      },
      [active],
    ),
  )
}
