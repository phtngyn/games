import { useCallback, useMemo } from 'react'
import type { CSSProperties, PointerEventHandler } from 'react'

import { radiusFor, type Cocktail } from '@/games/tropical-juice/logic'

import {
  BASE_JUICE_WIDTH,
  COIN_IMAGE,
  JUICE_LEVELS,
  juiceImage,
  projectToBoard,
  type BoardPoint,
  type JuiceOrder,
  type MergeBurstData,
} from './tropical-juice-config'

export function JuicePiece({ cocktail }: { cocktail: Cocktail }) {
  const point = projectToBoard(cocktail.x, cocktail.y)
  const width = BASE_JUICE_WIDTH * (cocktail.radius / radiusFor(0))

  return (
    <span
      className="pointer-events-none absolute z-[5] will-change-transform"
      style={pieceStyle(point, width)}
    >
      <JuiceShadow />
      <img
        src={juiceImage(cocktail.tier)}
        alt=""
        className="relative w-full object-contain drop-shadow-[2px_3px_2px_rgba(79,48,26,.25)]"
      />
    </span>
  )
}

export function MergeBurst({ burst }: { burst: MergeBurstData }) {
  const style = useMemo<CSSProperties>(
    () => ({ left: `${burst.left}%`, top: `${burst.top}%` }),
    [burst.left, burst.top],
  )

  return (
    <span className="pointer-events-none absolute z-20 size-1" style={style}>
      <span className="absolute top-1/2 left-1/2 size-16 -translate-x-1/2 -translate-y-1/2 animate-[juice-merge-ring_.55s_ease-out_forwards] rounded-full border-[3px] border-[#fff6a2] shadow-[0_0_18px_#ffd84a]" />
      {Array.from({ length: 8 }, (_, index) => (
        <MergeSpark key={index} index={index} />
      ))}
      <strong className="absolute bottom-5 left-1/2 -translate-x-1/2 animate-[juice-merge-score_.7s_ease-out_forwards] text-[clamp(.9rem,4vw,1.25rem)] font-black whitespace-nowrap text-white [text-shadow:0_2px_2px_#7b3d17,1px_0_0_#7b3d17,-1px_0_0_#7b3d17]">
        +{burst.points}
      </strong>
    </span>
  )
}

export function GameHud({
  coins,
  nextTier,
  orders,
  completedOrderId,
  orderProgress,
  serveableOrderIds,
  onServe,
}: {
  coins: number
  nextTier: number
  orders: readonly JuiceOrder[]
  completedOrderId: number | null
  orderProgress: ReadonlyMap<number, number>
  serveableOrderIds: ReadonlySet<number>
  onServe: (orderId: number) => void
}) {
  return (
    <>
      <div className="pointer-events-none absolute top-[2.5%] left-[4%] flex h-[5.5%] w-[34%] items-center justify-end rounded-full border-[clamp(1.5px,.5vw,3px)] border-[#4e963b] bg-[#fffdf2]/96 pr-[7%] pl-[12%] text-[clamp(1rem,4.6vw,1.5rem)] leading-none font-black tracking-[-.04em] text-[#6d311f] tabular-nums shadow-lg backdrop-blur-sm">
        <img
          src={COIN_IMAGE}
          alt=""
          className="absolute left-[-6%] aspect-square h-[108%] object-contain drop-shadow-md"
        />
        {coins}
      </div>
      <div
        className="pointer-events-none absolute top-[2.8%] right-[4%] flex h-[4.8%] w-[19%] items-center justify-center gap-[3%] rounded-full border-[clamp(1.5px,.45vw,3px)] border-[#4e963b] bg-[#fffdf2]/94 px-[3%] shadow-md backdrop-blur-sm"
        aria-label="Next juice"
      >
        <span className="text-[clamp(.48rem,2vw,.66rem)] leading-none font-black tracking-wide text-[#6d311f] uppercase">
          Next
        </span>
        <img
          src={juiceImage(nextTier)}
          alt=""
          className="h-[78%] min-w-0 flex-1 object-contain drop-shadow-sm"
        />
      </div>
      <div
        className="absolute top-[9.5%] left-1/2 flex w-[61%] -translate-x-1/2 justify-between gap-[7%]"
        aria-label="Current orders"
      >
        {orders.map((order) => (
          <OrderTicket
            key={order.id}
            order={order}
            completed={completedOrderId === order.id}
            progress={orderProgress.get(order.id) ?? 0}
            canServe={serveableOrderIds.has(order.id)}
            onServe={onServe}
          />
        ))}
      </div>
    </>
  )
}

export function AimGuide({
  start,
  end,
  dragging,
}: {
  start: BoardPoint
  end: BoardPoint
  dragging: boolean
}) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line
        x1={end.left}
        y1={end.top}
        x2={start.left}
        y2={start.top}
        vectorEffect="non-scaling-stroke"
        stroke={dragging ? 'rgba(255,255,255,.68)' : 'rgba(255,255,255,.38)'}
        strokeWidth={dragging ? 2.5 : 2}
        strokeLinecap="round"
        className="drop-shadow-[0_0_3px_rgba(255,255,255,.65)]"
      />
    </svg>
  )
}

export function Launcher({
  tier,
  dragging,
  style,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: {
  tier: number
  dragging: boolean
  style: CSSProperties
  onPointerDown: PointerEventHandler<HTMLButtonElement>
  onPointerMove: PointerEventHandler<HTMLButtonElement>
  onPointerUp: PointerEventHandler<HTMLButtonElement>
  onPointerCancel: PointerEventHandler<HTMLButtonElement>
}) {
  return (
    <button
      type="button"
      aria-label={`Drag left or right and release to shoot the ${JUICE_LEVELS[tier].replaceAll('_', ' ')}`}
      className={`absolute z-10 touch-none border-0 bg-transparent p-0 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <JuiceShadow />
      <img
        src={juiceImage(tier)}
        alt=""
        draggable={false}
        className="relative w-full object-contain drop-shadow-[2px_3px_2px_rgba(79,48,26,.25)]"
      />
    </button>
  )
}

export function LevelRail({ bestTier }: { bestTier: number }) {
  return (
    <div
      className="pointer-events-none absolute right-[7%] bottom-[2.2%] left-[7%] flex h-[6.2%] items-center rounded-[999px] border-[clamp(2px,.7vw,4px)] border-[#4e963b] bg-[#fffdf2]/96 px-[4%] shadow-lg"
      aria-label="Juice levels"
    >
      <ol className="flex size-full items-center justify-between gap-[1.5%]">
        {JUICE_LEVELS.map((juice, index) => (
          <li
            key={juice}
            className="flex min-w-0 flex-1 items-center justify-center"
            aria-label={`Juice level ${index + 1}`}
          >
            <img
              src={juiceImage(index)}
              alt=""
              className={`max-h-[clamp(1.3rem,4.3dvh,2.35rem)] max-w-full object-contain drop-shadow-sm ${index <= bestTier ? 'opacity-100' : 'opacity-45 grayscale-[35%]'}`}
            />
          </li>
        ))}
      </ol>
    </div>
  )
}

function OrderTicket({
  order,
  completed,
  progress,
  canServe,
  onServe,
}: {
  order: JuiceOrder
  completed: boolean
  progress: number
  canServe: boolean
  onServe: (orderId: number) => void
}) {
  const safeProgress = Math.max(0, Math.min(1, progress))
  const handleServe = useCallback(() => onServe(order.id), [onServe, order.id])
  const progressStyle = useMemo<CSSProperties>(
    () => ({ width: `${(1 - safeProgress) * 100}%` }),
    [safeProgress],
  )
  return (
    <article
      className={`relative flex aspect-[.82] min-w-0 flex-1 flex-col items-center rounded-[10%] border border-[#d5b46f] bg-[linear-gradient(145deg,rgba(255,253,235,.98),rgba(248,230,184,.97))] px-[8%] pt-[8%] pb-[8%] text-[#6d311f] shadow-[0_5px_10px_rgba(73,40,18,.25),inset_0_0_12px_rgba(255,255,255,.7)] transition duration-300 before:pointer-events-none before:absolute before:inset-[3%] before:rounded-[8%] before:border before:border-white/45 ${safeProgress > 0.8 ? 'animate-pulse border-[#cc593e]' : ''} ${completed ? 'scale-[1.03] opacity-100 drop-shadow-[0_0_8px_rgba(255,230,92,.85)] grayscale-0' : ''}`}
    >
      <strong className="max-w-full text-[clamp(.68rem,2.9vw,.95rem)] leading-none font-black tracking-[-.04em] whitespace-nowrap">
        Juice Order
      </strong>
      <span className="mt-[5%] h-px w-full bg-[#b46b43]/60" />
      <span className="mt-[3%] flex min-h-0 w-full flex-1 items-center justify-center gap-[2%]">
        {orderJuices(order).map(({ key, tier }) => (
          <img
            key={key}
            src={juiceImage(tier)}
            alt=""
            className="max-h-full min-w-0 flex-1 object-contain drop-shadow-sm"
          />
        ))}
      </span>
      <span className="mt-[2%] flex items-center gap-[.2rem] text-[clamp(.7rem,2.8vw,.9rem)] leading-none font-black">
        <img src={COIN_IMAGE} alt="" className="size-[clamp(.85rem,3.4vw,1.1rem)] object-contain" />
        {order.reward}
      </span>
      <button
        type="button"
        onClick={handleServe}
        disabled={!canServe}
        className="relative mt-[4%] w-full overflow-hidden rounded-full border-[clamp(1px,.4vw,2px)] border-[#34792f] bg-[#9d3f35] py-[3.5%] text-[clamp(.62rem,2.5vw,.8rem)] leading-none font-black tracking-wide text-white uppercase shadow-sm transition enabled:active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-[#8f8068]"
        aria-label={`Serve order, ${Math.ceil((1 - safeProgress) * order.timeLimitSeconds)} seconds remaining`}
      >
        <span
          className={`absolute inset-y-0 left-0 transition-[width] duration-100 ${canServe ? 'bg-[#4c9d45]' : 'bg-[#9a8c70]'}`}
          style={progressStyle}
        />
        <span className="relative">Serve</span>
      </button>
      {completed ? (
        <span className="absolute top-[5%] right-[8%] grid size-[clamp(.85rem,4vw,1.1rem)] place-items-center rounded-full bg-[#4c9d45] text-[clamp(.6rem,2.5vw,.75rem)] font-black text-white shadow-sm">
          ✓
        </span>
      ) : null}
    </article>
  )
}

function orderJuices(order: JuiceOrder) {
  const occurrences = new Map<number, number>()
  return order.tiers.map((tier) => {
    const occurrence = (occurrences.get(tier) ?? 0) + 1
    occurrences.set(tier, occurrence)
    return { key: `${tier}-${occurrence}`, tier }
  })
}

function MergeSpark({ index }: { index: number }) {
  const style = useMemo<CSSProperties>(() => {
    const angle = (Math.PI * 2 * index) / 8
    const distance = index % 2 === 0 ? 42 : 32
    return {
      '--spark-x': `${Math.cos(angle) * distance}px`,
      '--spark-y': `${Math.sin(angle) * distance}px`,
      animationDelay: `${index * 18}ms`,
    } as CSSProperties
  }, [index])

  return (
    <span
      className="absolute top-1/2 left-1/2 size-2 animate-[juice-merge-spark_.58s_ease-out_forwards] rounded-full bg-[#fff178] shadow-[0_0_7px_#ffb72e]"
      style={style}
    />
  )
}

function JuiceShadow() {
  return (
    <span className="absolute right-[4%] bottom-[-2%] h-[12%] w-[76%] rounded-full bg-[#56351f]/35 blur-[3px]" />
  )
}

function pieceStyle(point: BoardPoint, width: number): CSSProperties {
  return {
    left: `${point.left}%`,
    top: `${point.top}%`,
    width: `${width}%`,
    transform: `translate(-50%, -50%) scale(${point.scale})`,
  }
}
