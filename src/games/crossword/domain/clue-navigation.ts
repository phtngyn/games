export const nextClueIndex = (current: number, offset: number, clueCount: number) => {
  if (clueCount <= 0) return 0
  return (((current + offset) % clueCount) + clueCount) % clueCount
}
