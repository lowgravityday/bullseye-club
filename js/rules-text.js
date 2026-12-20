// Plain-English rules shown on the setup screen. iPhones have no hover, so
// these are always on screen and change as you tap each option.

export const HOW_TO_PLAY = {
  301: {
    title: 'How to play 301',
    text: 'Everyone starts on 301 and counts down. Each turn you throw three darts and take off what you hit. The first player to land on exactly zero wins. It’s the quicker cousin of 501, good for a short game.',
  },
  501: {
    title: 'How to play 501',
    text: 'Everyone starts on 501 and counts down. Each turn you throw three darts and take off what you hit. The first player to land on exactly zero wins. This is the classic pub and tournament game.',
  },
  cricket: {
    title: 'How to play Cricket',
    text: 'Only 15 through 20 and the bull count. Hit a number three times to close it: a double counts as two hits, a triple as three. Once you’ve closed a number, extra hits on it score points until every opponent closes it too. Close everything to win.',
  },
};

export const OPTION_HINTS = {
  straight: 'Finish on any dart that takes you to exactly zero. Go below zero and it’s a bust: your score goes back to where the turn started.',
  double: 'Your last dart must be a double, or the bull, that takes you to exactly zero. Going below zero or leaving 1 is a bust: your score goes back to where the turn started.',
  doubleIn: 'Your score doesn’t start counting down until you hit a double. That double counts, and so does everything after it.',
  standard: 'Extra hits on a number you’ve closed score points for you. Close everything with the most points to win.',
  cutthroat: 'Extra hits on a number you’ve closed give points to every opponent who hasn’t closed it. Close everything with the fewest points to win.',
};
