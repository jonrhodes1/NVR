export function createFeedbackMessage({ errors, elapsedMs }) {
  const seconds = Math.floor(elapsedMs / 1000);

  if (errors === 0 && seconds <= 30) {
    return {
      title: "Excellent",
      body: "Perfect and fast.",
    };
  }

  if (errors === 0) {
    return {
      title: "Brilliant",
      body: "Clean solve.",
    };
  }

  if (errors === 1) {
    return {
      title: "Strong solve",
      body: "One miss, quick correction.",
    };
  }

  return {
    title: "Nice recovery",
    body: "You stayed with it and found the answer.",
  };
}
