// The rules of one "hear the prompt, tap a choice" round, with no screen code.
export function createRound({ question, onDone }) {
  const tried = new Set();
  const round = {
    misses: 0,
    locked: false,
    get shouldReveal() {
      // After two misses, or sooner when only one wrong card exists.
      return this.misses >= Math.min(2, question.choices.length - 1);
    },
    tap(index) {
      if (this.locked || !Number.isInteger(index) || index < 0 || index >= question.choices.length) return 'ignored';
      if (index === question.answer) {
        this.locked = true;
        onDone({ firstTry: this.misses === 0 });
        return 'right';
      }
      if (tried.has(index)) return 'ignored';
      tried.add(index);
      this.misses++;
      return 'wrong';
    },
  };
  return round;
}
