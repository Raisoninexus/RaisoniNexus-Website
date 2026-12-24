import { serve, browser, openPage } from './harness.mjs';

const { server, url } = await serve();
const b = await browser();
let fail = 0;
const ok = (condition, message) => {
  if (!condition) { fail++; console.error('FAIL', message); }
  else console.log('ok  ', message);
};

const cases = [
  ['CSE (AI)', 675, 'Engineering Physics'],
  ['EnTC', 675, 'Engineering Physics'],
  ['Mechanical Engineering', 650, 'Matrices and Differential Calculus'],
  ['Computer Engineering', 650, 'Matrices and Differential Calculus']
];

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  for (const [branch, maxMarks, firstSubject] of cases) {
    const p = await openPage(b, { viewport });
    await p.goto(url + '/community.html');
    await p.waitForTimeout(700);
    ok(await p.locator('#sgpaBranch option').count() >= 11, `${branch} branch options available`);
    await p.fill('#studentName', 'Test Student');
    await p.selectOption('#sgpaBranch', branch);
    await p.selectOption('#sgpaSemester', '2');
    await p.waitForTimeout(100);

    ok(await p.locator('[data-theory-index]').count() === 5, `${branch} loads five theory subjects`);
    ok(await p.locator('[data-practical-index]').count() === 5, `${branch} loads five practical subjects`);
    ok((await p.locator('[data-theory-index]').first().innerText()).includes(firstSubject), `${branch} loads branch-specific theory subjects`);
    ok(await p.locator('#creditSummary').innerText() === '20 total credits', `${branch} totals 20 credits`);

    await p.evaluate(() => {
      document.querySelectorAll('[data-theory-index]').forEach((row) => {
        row.querySelector('[data-field="tae1"]').value = '10';
        row.querySelector('[data-field="tae2"]').value = '10';
        row.querySelector('[data-field="cae1"]').value = '20';
        row.querySelector('[data-field="cae2"]').value = '20';
        row.querySelector('[data-field="ese"]').value = '60';
        row.querySelector('[data-field="tae1"]').dispatchEvent(new Event('input', { bubbles: true }));
      });
      document.querySelectorAll('[data-practical-index]').forEach((row) => {
        const input = row.querySelector('[data-field="practical"]');
        input.value = input.max;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });

    await p.click('#calculateSgpa');
    await p.waitForTimeout(150);
    ok(await p.locator('#sgpaResult').isVisible(), `${branch} renders result dashboard`);
    ok(await p.locator('#resultSgpa').innerText() === '10.00', `${branch} calculates a perfect 10.00 provisional SGPA`);
    ok(await p.locator('#resultMaxMarks').innerText() === `out of ${maxMarks}`, `${branch} uses ${maxMarks} maximum marks`);
    ok(await p.locator('#subjectBreakdown tr').count() === 10, `${branch} renders ten subject breakdown rows`);

    await p.click('#resetSgpa');
    await p.waitForTimeout(100);
    ok(await p.locator('#studentName').inputValue() === '', `${branch} reset clears student details`);
    ok(await p.locator('[data-theory-index]').count() === 0, `${branch} reset clears loaded subjects`);

    ok(p.errors.length === 0, `${branch} at ${viewport.width}px clean console (${p.errors.join('|')})`);
    await p.context().close();
  }
}

const validationPage = await openPage(b, { viewport: { width: 1280, height: 800 } });
await validationPage.goto(url + '/community.html');
await validationPage.waitForTimeout(700);
await validationPage.click('#calculateSgpa');
await validationPage.waitForTimeout(100);
ok(await validationPage.locator('#validationSummary').isVisible(), 'empty mandatory fields show validation');
ok(/Enter the student name/.test(await validationPage.locator('#validationSummary').innerText()), 'student name validation is clear');
ok(await validationPage.evaluate(() => typeof window.SGPAEngine.gradeForPercentage === 'function'), 'modular grade engine is exposed');
ok(validationPage.errors.length === 0, 'validation flow clean console');
await validationPage.context().close();

await b.close();
server.close();
process.exit(fail ? 1 : 0);
