// Inlined into the FDE vs solutions engineer page. Without it the quiz is still readable.
(function () {
  var quiz = document.getElementById('quiz');
  var result = document.getElementById('quiz-result');
  quiz.addEventListener('submit', function (event) { event.preventDefault(); });
  quiz.addEventListener('change', function () {
    var picked = quiz.querySelectorAll('input:checked');
    var left = quiz.querySelectorAll('fieldset').length - picked.length;
    if (left > 0) { result.textContent = left + (left === 1 ? ' more.' : ' more. No pressure.'); return; }
    var fde = Array.prototype.filter.call(picked, function (input) { return input.value === 'fde'; }).length;
    result.textContent = fde === 5 ? 'Pure FDE. Someone hand this person a broken import.'
      : fde >= 3 ? 'Mostly FDE. You like people, but you like it working more.'
      : fde >= 1 ? 'Mostly solutions engineer. You could sell a comb to Mr. Mehta.'
      : 'Pure solutions engineer. You have already booked the next call.';
  });
})();
