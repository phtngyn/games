import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'

import {
  aim,
  createGame,
  LANE,
  shoot,
  step,
  type Cocktail,
  type CocktailMerger,
} from '@/games/cocktail-merger/logic'

const boardImage = '/games/tropical-juice/assets/board-background-close-perspective.png'
const assetRoot = '/games/tropical-juice/assets/sprites'

const juiceLevels = [
  'red_berry_juice',
  'lemon_juice',
  'green_lime_juice',
  'pink_coconut_drink',
  'orange_juice',
  'mint_mojito',
  'dragonfruit_drink',
  'blueberry_punch',
  'pink_smoothie',
  'tropical_punch_pitcher',
] as const

const dummyOrders = [
  { juice: 'green_lime_juice', reward: 120, active: true },
  { juice: 'blueberry_punch', reward: 240, active: false },
] as const

const FAR_Y = 25
const NEAR_Y = 72.5
const FAR_HALF_WIDTH = 33.5
const NEAR_HALF_WIDTH = 44

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}

function project(x: number, y: number) {
  const progress = Math.max(0, Math.min(1, y / LANE.length)) ** 1.04
  const halfWidth = mix(NEAR_HALF_WIDTH, FAR_HALF_WIDTH, progress)
  return {
    left: 50 + (x / LANE.halfWidth) * halfWidth,
    top: mix(NEAR_Y, FAR_Y, progress),
    scale: mix(1, 0.74, progress),
  }
}

function JuicePiece({ cocktail }: { cocktail: Cocktail }) {
  const point = project(cocktail.x, cocktail.y)
  const style = useMemo<CSSProperties>(
    () => ({
      left: `${point.left}%`,
      top: `${point.top}%`,
      transform: `translate(-50%, -50%) scale(${point.scale})`,
    }),
    [point.left, point.scale, point.top],
  )

  return (
    <span
      className="pointer-events-none absolute z-[5] w-[13%] will-change-transform"
      style={style}
    >
      <span className="absolute right-[4%] bottom-[-2%] h-[12%] w-[76%] rounded-full bg-[#56351f]/35 blur-[3px]" />
      <img
        src={`${assetRoot}/${juiceLevels[cocktail.tier]}.png`}
        alt=""
        className="relative w-full object-contain drop-shadow-[2px_3px_2px_rgba(79,48,26,.25)]"
      />
    </span>
  )
}

export default function TropicalJuiceScreen() {
  const boardRef = useRef<HTMLElement>(null)
  const frameRef = useRef(0)
  const gameRef = useRef(createGame())
  const draggingRef = useRef(false)
  const dragStartYRef = useRef(0)
  const [game, setGame] = useState(gameRef.current)
  const [dragging, setDragging] = useState(false)
  const [pullPercent, setPullPercent] = useState(0)

  const publish = useCallback((next: CocktailMerger) => {
    gameRef.current = next
    setGame(next)
  }, [])

  useEffect(() => {
    let previous = performance.now()
    const render = (now: number) => {
      const next = step(gameRef.current, (now - previous) / 1_000)
      gameRef.current = next
      setGame(next)
      previous = now
      frameRef.current = requestAnimationFrame(render)
    }
    frameRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frameRef.current)
  }, [])

  const aimFromPointer = useCallback((clientX: number) => {
    const board = boardRef.current
    if (!board) return
    const bounds = board.getBoundingClientRect()
    const screenPercent = (clientX - bounds.left) / bounds.width
    const laneX = ((screenPercent - 0.5) / (NEAR_HALF_WIDTH / 100)) * LANE.halfWidth
    gameRef.current = aim(gameRef.current, laneX)
    setGame(gameRef.current)
  }, [])

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (!gameRef.current.ready || gameRef.current.gameOver) return
      draggingRef.current = true
      dragStartYRef.current = event.clientY
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
      aimFromPointer(event.clientX)
    },
    [aimFromPointer],
  )

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (!draggingRef.current || !boardRef.current) return
      aimFromPointer(event.clientX)
      const height = boardRef.current.getBoundingClientRect().height
      setPullPercent(Math.min(10, Math.max(0, ((event.clientY - dragStartYRef.current) / height) * 100)))
    },
    [aimFromPointer],
  )

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (!draggingRef.current) return
      aimFromPointer(event.clientX)
      draggingRef.current = false
      setDragging(false)
      setPullPercent(0)
      publish(shoot(gameRef.current))
    },
    [aimFromPointer, publish],
  )

  const handlePointerCancel = useCallback(() => {
    draggingRef.current = false
    setDragging(false)
    setPullPercent(0)
  }, [])

  const launcher = project(game.launcherX, LANE.launchY)
  const launcherStyle = useMemo<CSSProperties>(
    () => ({
      left: `${launcher.left}%`,
      top: `${launcher.top + pullPercent}%`,
      transform: `translate(-50%, -50%) scale(${launcher.scale})`,
    }),
    [launcher.left, launcher.scale, launcher.top, pullPercent],
  )
  const guideEnd = project(game.launcherX, LANE.endStopY)
  const guideStartTop = launcher.top + pullPercent

  return (
    <section
      ref={boardRef}
      className="relative h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] touch-none overflow-hidden bg-[#6d3919] select-none"
      aria-label="Tropical Juice game board"
    >
      <img
        src={boardImage}
        alt="An empty tropical juice game board overlooking a sunny beach"
        className="size-full object-cover object-center"
      />

      <div className="pointer-events-none absolute top-[2.5%] left-[4%] flex h-[6.5%] w-[29%] items-center rounded-full border-[clamp(2px,.65vw,4px)] border-[#4e963b] bg-[#fffdf2]/96 pl-[13%] text-[clamp(1.05rem,5vw,1.75rem)] font-black text-[#6d311f] shadow-lg">
        <span className="absolute left-[-6%] grid aspect-square h-[120%] place-items-center rounded-full border-[clamp(2px,.65vw,4px)] border-[#db8d1d] bg-[#ffd33d] shadow-md">
          <span className="size-[48%] rounded-full border-2 border-[#e79b23] bg-[#ffec75]" />
        </span>
        {game.score}
      </div>

      <div
        className="pointer-events-none absolute top-[2.5%] right-[4%] grid aspect-square w-[19%] place-items-center rounded-[20%] border-[clamp(2px,.65vw,4px)] border-[#4e963b] bg-[#fffdf2]/96 p-[2%] shadow-lg"
        aria-label="Next juice"
      >
        <img
          src={`${assetRoot}/${juiceLevels[game.nextTier]}.png`}
          alt=""
          className="size-[72%] object-contain drop-shadow-sm"
        />
        <span className="absolute top-full mt-[2%] text-[clamp(.65rem,3vw,1rem)] leading-none font-black tracking-tight text-[#fffdf2] uppercase [text-shadow:0_2px_2px_#63351f,1px_0_0_#63351f,-1px_0_0_#63351f]">
          Next
        </span>
      </div>

      <div
        className="pointer-events-none absolute top-[10.1%] left-1/2 flex w-[47%] -translate-x-1/2 justify-between"
        aria-label="Current orders"
      >
        {dummyOrders.map((order) => (
          <article
            key={order.juice}
            className={`flex aspect-[.78] w-[43%] flex-col items-center px-[3%] pt-[7%] pb-[6%] text-[#6d311f] ${
              order.active ? '' : 'opacity-55 grayscale-[35%]'
            }`}
          >
            <strong className="text-[clamp(.6875rem,2.8vw,.8rem)] leading-none font-black tracking-[-.03em] whitespace-nowrap">
              Juice Order
            </strong>
            <span className="mt-[5%] h-px w-[82%] bg-[#b46b43]/60" />
            <img
              src={`${assetRoot}/${order.juice}.png`}
              alt=""
              className="mt-[2%] min-h-0 w-[78%] flex-1 object-contain drop-shadow-sm"
            />
            <span className="flex items-center gap-[.2rem] text-[clamp(.625rem,2.4vw,.7rem)] leading-none font-black">
              <span className="inline-block size-[.55rem] rounded-full bg-[#f5bd2e] shadow-[inset_0_0_0_1px_#c8791d]" />
              {order.reward}
            </span>
          </article>
        ))}
      </div>

      {game.ready ? (
        <svg
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            x1={guideEnd.left}
            y1={guideEnd.top}
            x2={launcher.left}
            y2={guideStartTop}
            vectorEffect="non-scaling-stroke"
            stroke={dragging ? 'rgba(255,255,255,.98)' : 'rgba(255,255,255,.72)'}
            strokeWidth={dragging ? 4 : 3}
            strokeLinecap="round"
            className="drop-shadow-[0_0_3px_rgba(255,255,255,.65)]"
          />
        </svg>
      ) : null}

      {game.cocktails.toSorted((first, second) => second.y - first.y).map((cocktail) => (
        <JuicePiece key={cocktail.id} cocktail={cocktail} />
      ))}

      {game.ready ? (
        <button
          type="button"
          aria-label={`Drag to choose a lane, pull down, and release to shoot the ${juiceLevels[game.currentTier].replaceAll('_', ' ')}`}
          className={`absolute z-10 w-[13%] touch-none border-0 bg-transparent p-0 ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={launcherStyle}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <span className="absolute right-[4%] bottom-[-2%] h-[12%] w-[76%] rounded-full bg-[#56351f]/35 blur-[3px]" />
          <img
            src={`${assetRoot}/${juiceLevels[game.currentTier]}.png`}
            alt=""
            draggable={false}
            className="relative w-full object-contain drop-shadow-[2px_3px_2px_rgba(79,48,26,.25)]"
          />
        </button>
      ) : null}

      <div
        className="pointer-events-none absolute right-[7%] bottom-[2.2%] left-[7%] flex h-[6.2%] items-center rounded-[999px] border-[clamp(2px,.7vw,4px)] border-[#4e963b] bg-[#fffdf2]/96 px-[4%] shadow-lg"
        aria-label="Juice levels"
      >
        <ol className="flex size-full items-center justify-between gap-[1.5%]">
          {juiceLevels.map((juice, index) => (
            <li
              key={juice}
              className="flex min-w-0 flex-1 items-center justify-center"
              aria-label={`Juice level ${index + 1}`}
            >
              <img
                src={`${assetRoot}/${juice}.png`}
                alt=""
                className={`max-h-[clamp(1.3rem,4.3dvh,2.35rem)] max-w-full object-contain drop-shadow-sm ${
                  index <= game.bestTier ? 'opacity-100' : 'opacity-45 grayscale-[35%]'
                }`}
              />
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
