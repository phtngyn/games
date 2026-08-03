export type TriviaQuestion = {
  category: string
  type: 'boolean' | 'multiple'
  difficulty: 'easy' | 'hard' | 'medium'
  question: string
  correct_answer: string
  incorrect_answers: string[]
}

export type TriviaRound = TriviaQuestion & {
  answers: string[]
}

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = shuffled[index]
    const replacement = shuffled[swapIndex]
    if (current === undefined || replacement === undefined) continue
    shuffled[index] = replacement
    shuffled[swapIndex] = current
  }
  return shuffled
}

export function createRounds(questions: readonly TriviaQuestion[]): TriviaRound[] {
  return shuffle(questions).map((question) => ({
    answers: shuffle([question.correct_answer, ...question.incorrect_answers]),
    category: question.category,
    correct_answer: question.correct_answer,
    difficulty: question.difficulty,
    incorrect_answers: question.incorrect_answers,
    question: question.question,
    type: question.type,
  }))
}
