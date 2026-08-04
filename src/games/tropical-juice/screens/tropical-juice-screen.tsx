import { play } from 'cuelume'
import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'

import { useShellBar } from '@/app/shell/shell-bar-context'
import {
  aim,
  createGame,
  LANE,
  radiusFor,
  shoot,
  step,
  type CocktailMerger,
} from '@/games/tropical-juice/logic'

import {
  AimGuide,
  GameHud,
  JuicePiece,
  Launcher,
  LevelRail,
  MergeBurst,
} from '../tropical-juice-board'
import {
  BASE_JUICE_WIDTH,
  BOARD_IMAGE,
  createOrder,
  juicesForOrder,
  orderDifficulty,
  pointerXToLane,
  projectToBoard,
  TROPICAL_RULES,
  type JuiceOrder,
  type MergeBurstData,
} from '../tropical-juice-config'

type TimedOrder = {
  order: JuiceOrder
  startedAt: number
  expiresAt: number
}

const NO_SERVEABLE_ORDERS = new Set<number>()
const SHOOTING_FIELD_TOP = 0.3

export default function TropicalJuiceScreen() {
  const setShellBar = useShellBar()
  const boardRef = useRef<HTMLElement>(null)
  const frameRef = useRef(0)
  const effectTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const previousMotionRef = useRef(new Map<number, { vx: number; vy: number }>())
  const lastClashSoundRef = useRef(0)
  const gameRef = useRef(createGame(Math.random, TROPICAL_RULES))
  if (!gameRef.current.rules) gameRef.current = createGame(Math.random, TROPICAL_RULES)
  const draggingRef = useRef(false)
  const orderIdRef = useRef(2)
  const resolvedOrdersRef = useRef(0)
  const sessionStartedAtRef = useRef(performance.now())
  const initialOrderTimeRef = useRef(sessionStartedAtRef.current)
  const [game, setGame] = useState(gameRef.current)
  const [dragging, setDragging] = useState(false)
  const [mergeBursts, setMergeBursts] = useState<MergeBurstData[]>([])
  const [coins, setCoins] = useState(0)
  const [orderSlots, setOrderSlots] = useState<TimedOrder[]>(() => [
    timeOrder(createOrder(1), initialOrderTimeRef.current),
    timeOrder(createOrder(2), initialOrderTimeRef.current),
  ])
  const ordersRef = useRef(orderSlots)
  const [completedOrderId, setCompletedOrderId] = useState<number | null>(null)

  const publish = useCallback((next: CocktailMerger) => {
    gameRef.current = next
    setGame(next)
  }, [])

  const resetGame = useCallback(() => {
    for (const timer of effectTimersRef.current) clearTimeout(timer)
    effectTimersRef.current.length = 0
    previousMotionRef.current.clear()
    lastClashSoundRef.current = 0
    draggingRef.current = false
    orderIdRef.current = 2
    resolvedOrdersRef.current = 0
    sessionStartedAtRef.current = performance.now()

    const nextOrders = [
      timeOrder(createOrder(1), sessionStartedAtRef.current),
      timeOrder(createOrder(2), sessionStartedAtRef.current),
    ]
    ordersRef.current = nextOrders
    setOrderSlots(nextOrders)
    setCoins(0)
    setCompletedOrderId(null)
    setMergeBursts([])
    setDragging(false)
    publish(createGame(Math.random, TROPICAL_RULES))
    play('release', { volume: 0.24 })
  }, [publish])

  useEffect(() => {
    setShellBar({
      leading: undefined,
      trailing: (
        <button
          type="button"
          onClick={resetGame}
          data-cuelume-toggle="page"
          className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted"
          aria-label="Reset game"
        >
          <RefreshCw className="size-4.5" />
        </button>
      ),
    })
    return () => setShellBar(null)
  }, [resetGame, setShellBar])

  useEffect(() => {
    let previous = performance.now()
    const effectTimers = effectTimersRef.current
    const render = (now: number) => {
      let next = step(gameRef.current, (now - previous) / 1_000)
      const nextMotion = new Map<number, { vx: number; vy: number }>()
      let strongestImpact = 0
      for (const cocktail of next.cocktails) {
        const prior = previousMotionRef.current.get(cocktail.id)
        nextMotion.set(cocktail.id, { vx: cocktail.vx, vy: cocktail.vy })
        if (!prior) continue
        strongestImpact = Math.max(
          strongestImpact,
          Math.hypot(cocktail.vx - prior.vx, cocktail.vy - prior.vy),
        )
      }
      previousMotionRef.current = nextMotion
      if (strongestImpact > 135 && now - lastClashSoundRef.current > 110) {
        play('press', { volume: Math.min(0.28, 0.12 + strongestImpact / 4_000) })
        lastClashSoundRef.current = now
      }
      gameRef.current = next
      setGame(next)
      if (!next.gameOver) {
        const currentOrders = ordersRef.current
        let penalty = 0
        let replaced = false
        const elapsedSeconds = (now - sessionStartedAtRef.current) / 1_000
        const refreshedOrders = currentOrders.map((slot) => {
          if (now < slot.expiresAt) return slot
          replaced = true
          penalty += slot.order.reward / 2
          resolvedOrdersRef.current += 1
          const replacement = createOrder(
            ++orderIdRef.current,
            undefined,
            orderDifficulty(elapsedSeconds, resolvedOrdersRef.current),
          )
          return timeOrder(replacement, now)
        })
        if (replaced) {
          ordersRef.current = refreshedOrders
          setOrderSlots(refreshedOrders)
          setCoins((current) => current - penalty)
          play('press', { volume: 0.34 })
        }
      }
      if (next.mergeEvents.length > 0) {
        play('sparkle', { volume: 0.32 })
        const bursts = next.mergeEvents.map((event) => {
          const point = projectToBoard(event.x, event.y)
          return { id: event.id, left: point.left, top: point.top, points: event.points }
        })
        setMergeBursts((current) => [...current, ...bursts])
        for (const burst of bursts) {
          effectTimers.push(
            setTimeout(
              () => setMergeBursts((current) => current.filter((item) => item.id !== burst.id)),
              760,
            ),
          )
        }
      }
      previous = now
      frameRef.current = requestAnimationFrame(render)
    }
    frameRef.current = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(frameRef.current)
      for (const timer of effectTimers) clearTimeout(timer)
    }
  }, [])

  const aimFromPointer = useCallback((clientX: number) => {
    const board = boardRef.current
    if (!board) return
    const bounds = board.getBoundingClientRect()
    const laneX = pointerXToLane(clientX, bounds)
    gameRef.current = aim(gameRef.current, laneX)
    setGame(gameRef.current)
  }, [])

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!gameRef.current.ready || gameRef.current.gameOver) return
      if (event.pointerType === 'mouse' && event.button !== 0) return

      const interactiveControl =
        event.target instanceof Element ? event.target.closest('button') : null
      if (interactiveControl && !interactiveControl.hasAttribute('data-juice-launcher')) return

      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientY < bounds.top + bounds.height * SHOOTING_FIELD_TOP) return

      draggingRef.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
      aimFromPointer(event.clientX)
    },
    [aimFromPointer],
  )

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!draggingRef.current) return
      aimFromPointer(event.clientX)
    },
    [aimFromPointer],
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!draggingRef.current) return
      aimFromPointer(event.clientX)
      draggingRef.current = false
      setDragging(false)
      play('release', { volume: 0.3 })
      publish(shoot(gameRef.current))
    },
    [aimFromPointer, publish],
  )

  const handlePointerCancel = useCallback(() => {
    draggingRef.current = false
    setDragging(false)
  }, [])

  const serveableOrderIds = useMemo(
    () =>
      new Set(
        orderSlots
          .filter(({ order }) => juicesForOrder(order, game.cocktails) !== null)
          .map(({ order }) => order.id),
      ),
    [game.cocktails, orderSlots],
  )
  const handleServe = useCallback(
    (orderId: number) => {
      const slotIndex = ordersRef.current.findIndex(({ order }) => order.id === orderId)
      const activeSlot = ordersRef.current[slotIndex]
      const activeOrder = activeSlot?.order
      const matchedIds = juicesForOrder(activeOrder, gameRef.current.cocktails)
      if (!activeOrder || slotIndex < 0 || !matchedIds) return

      const servedIds = new Set(matchedIds)
      publish({
        ...gameRef.current,
        cocktails: gameRef.current.cocktails.filter(({ id }) => !servedIds.has(id)),
        activeShotId:
          gameRef.current.activeShotId !== null && servedIds.has(gameRef.current.activeShotId)
            ? null
            : gameRef.current.activeShotId,
      })
      setCoins((current) => current + activeOrder.reward)
      setCompletedOrderId(activeOrder.id)
      play('success', { volume: 0.42 })

      resolvedOrdersRef.current += 1
      const now = performance.now()
      const elapsedSeconds = (now - sessionStartedAtRef.current) / 1_000
      const replacementOrder = createOrder(
        ++orderIdRef.current,
        undefined,
        orderDifficulty(elapsedSeconds, resolvedOrdersRef.current),
      )
      const nextOrders = ordersRef.current.with(slotIndex, timeOrder(replacementOrder, now))
      ordersRef.current = nextOrders
      setOrderSlots(nextOrders)
      effectTimersRef.current.push(
        setTimeout(() => {
          setCompletedOrderId(null)
        }, 460),
      )
    },
    [publish],
  )
  const displayedOrders = useMemo(() => orderSlots.map(({ order }) => order), [orderSlots])
  const orderProgress = new Map(
    orderSlots.map((slot) => [
      slot.order.id,
      (performance.now() - slot.startedAt) / (slot.expiresAt - slot.startedAt),
    ]),
  )

  const launcher = projectToBoard(game.launcherX, LANE.launchY)
  const radiusGrowth = game.rules?.radiusGrowth ?? TROPICAL_RULES.radiusGrowth
  const launcherWidth =
    BASE_JUICE_WIDTH * (radiusFor(game.currentTier, radiusGrowth) / radiusFor(0))
  const launcherStyle = useMemo<CSSProperties>(
    () => ({
      left: `${launcher.left}%`,
      top: `${launcher.top}%`,
      width: `${launcherWidth}%`,
      transform: `translate(-50%, -50%) scale(${launcher.scale})`,
    }),
    [launcher.left, launcher.scale, launcher.top, launcherWidth],
  )
  const guideEnd = useMemo(() => projectToBoard(game.launcherX, LANE.overflowY), [game.launcherX])
  const guideStart = useMemo(
    () => ({
      left: launcher.left,
      top: launcher.top,
      scale: launcher.scale,
    }),
    [launcher.left, launcher.scale, launcher.top],
  )

  return (
    <section
      ref={boardRef}
      className="relative h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] touch-none overflow-hidden bg-[#6d3919] select-none [&_img]:pointer-events-none [&_img]:select-none [&_img]:[-webkit-user-drag:none]"
      aria-label="Tropical Juice game board"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <img
        src={BOARD_IMAGE}
        alt="An empty tropical juice game board overlooking a sunny beach"
        className="size-full object-cover object-center"
      />

      <GameHud
        coins={coins}
        nextTier={game.nextTier}
        orders={displayedOrders}
        completedOrderId={completedOrderId}
        orderProgress={orderProgress}
        serveableOrderIds={completedOrderId === null ? serveableOrderIds : NO_SERVEABLE_ORDERS}
        onServe={handleServe}
      />

      {game.ready ? <AimGuide start={guideStart} end={guideEnd} dragging={dragging} /> : null}

      {game.cocktails
        .toSorted((first, second) => second.y - first.y)
        .map((cocktail) => (
          <JuicePiece key={cocktail.id} cocktail={cocktail} />
        ))}
      {mergeBursts.map((burst) => (
        <MergeBurst key={burst.id} burst={burst} />
      ))}
      {mergeBursts.length > 0 ? (
        <span className="pointer-events-none absolute inset-0 z-15 animate-[juice-merge-flash_.22s_ease-out_forwards] bg-[#fff6b8]" />
      ) : null}

      {game.ready ? (
        <Launcher tier={game.currentTier} dragging={dragging} style={launcherStyle} />
      ) : null}

      {game.gameOver ? (
        <div className="absolute inset-0 z-30 grid place-items-center bg-[#4b210f]/55 px-6 backdrop-blur-[2px]">
          <div className="w-full max-w-72 rounded-3xl border-4 border-[#4e963b] bg-[#fffdf2] p-6 text-center shadow-2xl">
            <h2 className="text-3xl font-black text-[#6d311f]">Game over!</h2>
            <p className="mt-2 font-bold text-[#8b5637]">The juice pile reached the deadline.</p>
            <button
              type="button"
              onClick={resetGame}
              className="mt-5 rounded-full bg-[#4e963b] px-7 py-3 text-lg font-black text-white shadow-md active:translate-y-0.5"
            >
              Play again
            </button>
          </div>
        </div>
      ) : null}

      <LevelRail bestTier={game.bestTier} />
    </section>
  )
}

function timeOrder(order: JuiceOrder, startedAt: number): TimedOrder {
  return {
    order,
    startedAt,
    expiresAt: startedAt + order.timeLimitSeconds * 1_000,
  }
}
