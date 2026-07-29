import { useMemo } from 'react'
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
    <span className="pointer-events-none absolute z-[5] will-change-transform" style={pieceStyle(point, width)}>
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
    <span
      className="pointer-events-none absolute z-20 size-1"
      style={style}
    >
      <span className="absolute top-1/2 left-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#fff6a2] shadow-[0_0_18px_#ffd84a] animate-[juice-merge-ring_.55s_ease-out_forwards]" />
      {Array.from({ length: 8 }, (_, index) => (
        <MergeSpark key={index} index={index} />
      ))}
      <strong className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[clamp(.9rem,4vw,1.25rem)] font-black whitespace-nowrap text-white [text-shadow:0_2px_2px_#7b3d17,1px_0_0_#7b3d17,-1px_0_0_#7b3d17] animate-[juice-merge-score_.7s_ease-out_forwards]">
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
}: {
  coins: number
  nextTier: number
  orders: readonly JuiceOrder[]
  completedOrderId: number | null
}) {
  return (
    <>
      <div className="pointer-events-none absolute top-[2.5%] left-[4%] flex h-[6.5%] w-[29%] items-center rounded-full border-[clamp(2px,.65vw,4px)] border-[#4e963b] bg-[#fffdf2]/96 pl-[13%] text-[clamp(1.05rem,5vw,1.75rem)] font-black text-[#6d311f] shadow-lg">
        <img src={COIN_IMAGE} alt="" className="absolute left-[-7%] aspect-square h-[125%] object-contain drop-shadow-md" />
        {coins}
      </div>
      <div
        className="pointer-events-none absolute top-[2.5%] right-[4%] grid aspect-square w-[19%] place-items-center rounded-[20%] border-[clamp(2px,.65vw,4px)] border-[#4e963b] bg-[#fffdf2]/96 p-[2%] shadow-lg"
        aria-label="Next juice"
      >
        <img src={juiceImage(nextTier)} alt="" className="size-[72%] object-contain drop-shadow-sm" />
        <span className="absolute top-full mt-[2%] text-[clamp(.65rem,3vw,1rem)] leading-none font-black tracking-tight text-[#fffdf2] uppercase [text-shadow:0_2px_2px_#63351f,1px_0_0_#63351f,-1px_0_0_#63351f]">
          Next
        </span>
      </div>
      <div
        className="pointer-events-none absolute top-[10.1%] left-1/2 flex w-[47%] -translate-x-1/2 justify-between"
        aria-label="Current orders"
      >
        {orders.map((order, index) => (
          <OrderTicket
            key={order.id}
            order={order}
            queued={index > 0}
            completed={completedOrderId === order.id}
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
    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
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
      aria-label={`Drag to choose a lane, pull down, and release to shoot the ${JUICE_LEVELS[tier].replaceAll('_', ' ')}`}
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
          <li key={juice} className="flex min-w-0 flex-1 items-center justify-center" aria-label={`Juice level ${index + 1}`}>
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
  queued,
  completed,
}: {
  order: JuiceOrder
  queued: boolean
  completed: boolean
}) {
  return (
    <article
      className={`relative flex aspect-[.78] w-[43%] flex-col items-center px-[3%] pt-[7%] pb-[6%] text-[#6d311f] transition duration-300 ${queued ? 'opacity-55 grayscale-[35%]' : ''} ${completed ? 'scale-[1.03] opacity-100 grayscale-0 drop-shadow-[0_0_6px_rgba(255,230,92,.75)]' : ''}`}
    >
      <strong className="text-[clamp(.6875rem,2.8vw,.8rem)] leading-none font-black tracking-[-.03em] whitespace-nowrap">Juice Order</strong>
      <span className="mt-[5%] h-px w-[82%] bg-[#b46b43]/60" />
      <img src={juiceImage(order.tier)} alt="" className="mt-[2%] min-h-0 w-[78%] flex-1 object-contain drop-shadow-sm" />
      <span className="flex items-center gap-[.2rem] text-[clamp(.625rem,2.4vw,.7rem)] leading-none font-black">
        <img src={COIN_IMAGE} alt="" className="size-[.8rem] object-contain" />
        {order.reward}
      </span>
      {completed ? (
        <span className="absolute top-[5%] right-[8%] grid size-[clamp(.85rem,4vw,1.1rem)] place-items-center rounded-full bg-[#4c9d45] text-[clamp(.6rem,2.5vw,.75rem)] font-black text-white shadow-sm">✓</span>
      ) : null}
    </article>
  )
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

  return <span className="absolute top-1/2 left-1/2 size-2 rounded-full bg-[#fff178] shadow-[0_0_7px_#ffb72e] animate-[juice-merge-spark_.58s_ease-out_forwards]" style={style} />
}

function JuiceShadow() {
  return <span className="absolute right-[4%] bottom-[-2%] h-[12%] w-[76%] rounded-full bg-[#56351f]/35 blur-[3px]" />
}

function pieceStyle(point: BoardPoint, width: number): CSSProperties {
  return {
    left: `${point.left}%`,
    top: `${point.top}%`,
    width: `${width}%`,
    transform: `translate(-50%, -50%) scale(${point.scale})`,
  }
}
