function getLabelForField(labelHtml: string): string | undefined {
  // simulate
  const textContent = "Have you ever been issued a Cisco Employee ID or Cisco Email Address? *";
  if (textContent.length < 60) return textContent.trim();
  return undefined;
}

console.log(getLabelForField(""));
