import { strict as assert } from "node:assert";
import { test } from "node:test";
import { calculateEMI } from "../src/lib/calculators/emi-calculator";
import { calculateCarLoanEMI } from "../src/lib/calculators/automobile-calculators";
import { calculateCreditCardPayoff, calculateIncomeTax } from "../src/lib/calculators/finance-calculators";
import { calculateSalaryInHand } from "../src/lib/calculators/more-calculators";
import { calculateStampDuty } from "../src/lib/calculators/realestate-calculators";
import { calculateDateDifference, convertTimeZone, numberToWords, romanToInteger } from "../src/lib/calculators/converters-calculators";
import { calculateWorkingDays } from "../src/lib/calculators/datetime-calculators";
import { evaluateScientificExpression } from "../src/lib/calculators/scientific-calculator";
import { analyzeText } from "../src/lib/calculators/math-calculators";
import { markdownToHtml, parseAndConvertUrl } from "../src/lib/calculators/developer-tools";
import { GET as fetchChat } from "../src/pages/api/fetch-chat";

test("zero-interest loans repay the principal and finish with zero outstanding", () => {
  const payment = calculateEMI(1200, 0, 1);
  assert.equal(payment.emi, 100);
  assert.equal(payment.totalInterest, 0);
  assert.equal(payment.amortizationSchedule.at(-1)?.remainingPrincipal, 0);
  assert.equal(calculateCarLoanEMI(1400, 200, 0, 1).monthlyEMI, 100);
});

test("a payment equal to monthly interest cannot pay off a card", () => {
  assert.equal(calculateCreditCardPayoff(1000, 12, 10).monthsToPayoff, -1);
});

test("custom stamp duty honors the entered rate", () => {
  assert.equal(calculateStampDuty(100_000, "custom", "male", 8).stampDuty, 8_000);
});

test("both tax estimates use the same slabs and apply relief above the rebate threshold", () => {
  const tax = calculateIncomeTax(1_285_000);
  assert.equal(tax.totalTax, 10_400);
  assert.equal(calculateSalaryInHand(1_285_000, 0, 0).totalTax, tax.totalTax);
});

test("calendar and time zone calculations handle holidays and clock changes", () => {
  assert.equal(calculateDateDifference("2026-03-08", "2026-03-09").days, 1);
  assert.equal(calculateWorkingDays("2026-01-05", "2026-01-09", true, ["2026-01-05"]).workingDays, 4);
  assert.match(convertTimeZone("2026-11-01T04:00", "America/New_York", "UTC"), /09:00:00 AM/);
  assert.match(convertTimeZone("2026-03-08T02:30", "America/New_York", "UTC"), /unambiguous/);
});

test("scientific expressions handle functions, operator precedence and overflow", () => {
  assert.equal(evaluateScientificExpression("exp(1)").result, Math.E);
  assert.equal(evaluateScientificExpression("-2^2").result, -4);
  assert.equal(evaluateScientificExpression("2^-3").result, 0.125);
  assert.ok(evaluateScientificExpression("171!").error);
});

test("text tools recognize Unicode, large integers and query strings", () => {
  assert.equal(analyzeText("🙂").charactersWithSpaces, 1);
  assert.equal(numberToWords(1_000_000_000_000), "One Trillion");
  assert.equal(romanToInteger("IL"), 0);
  assert.deepEqual(parseAndConvertUrl("x=1&y=2").params, [{ key: "x", value: "1" }, { key: "y", value: "2" }]);
});

test("Markdown treats fenced code and raw HTML as text", () => {
  const html = markdownToHtml("```js\n**raw**\n```\n\n<em>literal</em>");
  assert.match(html, /\*\*raw\*\*/);
  assert.doesNotMatch(html, /<strong>|<em>/);
  assert.match(markdownToHtml("# Preview", true), /<h2>Preview<\/h2>/);
});

function chatRequest(url: string) {
  const request = new Request(`https://www.toolhubs.me/api/fetch-chat?url=${encodeURIComponent(url)}`);
  return fetchChat({ request } as Parameters<typeof fetchChat>[0]);
}

test("chat import rejects unsupported providers and uses a fixed origin for supported shares", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (_input: RequestInfo | URL, _init?: RequestInit) =>
    Response.json({ content: "Conversation" })
  );
  assert.equal((await chatRequest("https://example.com/share/sample")).status, 400);
  assert.equal(upstream.mock.callCount(), 0);
  assert.equal((await chatRequest("https://chatgpt.com/share/sample")).status, 200);
  assert.equal(upstream.mock.calls[0].arguments[0], "https://chatgpt.com/backend-api/share/sample");
  assert.equal((upstream.mock.calls[0].arguments[1] as RequestInit).redirect, "error");
});
