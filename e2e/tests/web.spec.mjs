import { test, expect } from '../fixtures.mjs';

const MOCK_CREATOR = {
  id: 'u-creator-1',
  name: 'Dr. Jane Doe',
  email: 'creator@example.com',
  institution: 'IPB University',
  role: 'creator',
  default_method: 'AHP',
};

const MOCK_EXPERT = {
  id: 'u-expert-1',
  name: 'Prof. Budi',
  email: 'expert@example.com',
  institution: 'ITB',
  role: 'expert',
};

const MOCK_CASES = [
  {
    id: 'case-1',
    name: 'E-Learning Platform Selection',
    description: 'Select the best LMS for faculty',
    method: 'AHP',
    status: 'active',
    deadline: '2026-12-31T23:59:00Z',
    totalExperts: 2,
    completedExperts: 1,
    criteria: [
      { id: 'c1', name: 'Cost', level: 1 },
      { id: 'c2', name: 'Usability', level: 1 },
    ],
    alternatives: [
      { id: 'a1', name: 'Moodle' },
      { id: 'a2', name: 'Canvas' },
    ],
    experts: [],
  },
];

async function mockWebApi(page, activeUser = null) {
  let currentUser = activeUser;
  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.endsWith('/users/me/profile') && method === 'PATCH') {
      const body = route.request().postDataJSON();
      currentUser = { ...(currentUser || MOCK_CREATOR), name: body.name, institution: body.institution };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: currentUser }) });
    }
    if (url.endsWith('/users/me')) {
      if (!currentUser) return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Unauthorized' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: currentUser }) });
    }
    if (url.endsWith('/auth/login/creator') && method === 'POST') {
      currentUser = MOCK_CREATOR;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { user: MOCK_CREATOR } }) });
    }
    if (url.endsWith('/auth/login/expert') && method === 'POST') {
      currentUser = MOCK_EXPERT;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { user: MOCK_EXPERT } }) });
    }
    if (url.endsWith('/auth/logout')) {
      currentUser = null;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    }
    if (url.includes('/cases') && method === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_CASES }) });
    }
    if (url.includes('/experts/dashboard')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_CASES }) });
    }
    if (url.includes('/experts')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [MOCK_EXPERT] }) });
    }
    if (url.includes('/notifications')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    }
    if (url.includes('/methods')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            { code: 'AHP', label: 'AHP', description: 'Analytic Hierarchy Process', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
            { code: 'ANP', label: 'ANP', description: 'Analytic Network Process', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
            { code: 'FUZZY_AHP', label: 'Fuzzy AHP', description: 'Fuzzy Analytic Hierarchy Process', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
            { code: 'ISM', label: 'ISM', description: 'Interpretive Structural Modelling', is_selectable: true, structure_tier: 'single_tier', max_elements: 40 },
          ],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
  });
}

test.describe('Web Version (DecideAI.html)', () => {
  test('renders Landing in English by default with Desktop Download Card and switches to Indonesian', async ({ page, pageErrors }) => {
    await mockWebApi(page, null);
    await page.goto('/DecideAI.html');

    // Default English landing copy (allow extra time for cold Babel standalone compile)
    await expect(page.getByRole('button', { name: /Sign in as Case Creator/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Sign in as Expert/i })).toBeVisible();

    // Desktop Download Card must be visible on Web with Windows & macOS links
    const dlCard = page.getByTestId('desktop-download-card');
    await expect(dlCard).toBeVisible();
    await expect(dlCard).toContainText('Download Think Decision Desktop');
    await expect(page.getByTestId('download-windows')).toHaveAttribute('href', /github\.com\/thabedtholibb\/thinkdecision\/releases/);
    await expect(page.getByTestId('download-macos')).toHaveAttribute('href', /github\.com\/thabedtholibb\/thinkdecision\/releases/);

    // TrueFocus headline must wrap cleanly and not collide with the workflow card
    const h1Box = await page.locator('h1').boundingBox();
    const cardBox = await page.locator('main .anim-float').boundingBox();
    expect(h1Box).not.toBeNull();
    expect(cardBox).not.toBeNull();
    expect(h1Box.x + h1Box.width).toBeLessThanOrEqual(cardBox.x + 20);

    // Switch to Bahasa Indonesia
    await page.getByRole('button', { name: 'ID', exact: true }).click();
    await expect(page.getByRole('button', { name: /Masuk sebagai Pembuat Kasus/i })).toBeVisible();
    await expect(dlCard).toContainText('Unduh Think Decision Desktop');
    await expect(page.getByTestId('download-windows')).toContainText('Unduh untuk Windows');
    await expect(page.getByTestId('download-macos')).toContainText('Unduh untuk macOS');
  });

  test('Creator login, Sidebar labels & collapse/expand animation, and Case Wizard work cleanly', async ({ page, pageErrors }) => {
    await mockWebApi(page, MOCK_CREATOR);
    await page.goto('/DecideAI.html');

    await page.getByRole('button', { name: /Sign in as Case Creator/i }).click();
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByTestId('btn-google-login')).toBeVisible();
    await page.locator('input[name="email"]').fill('creator@example.com');
    await page.locator('input[name="password"]').fill('password123');
    await page.getByRole('button', { name: /Sign in/i }).last().click();

    // Creator dashboard + Command Center + Sidebar labels visible + URL updated
    const aside = page.locator('aside');
    await expect(aside).toBeVisible();
    await expect(page).toHaveURL(/#\/dashboard$/);
    await expect(page.getByTestId('creator-command-center')).toBeVisible();
    await expect(page.getByTestId('pipeline-filter-all')).toBeVisible();
    await expect(aside).toContainText('Dashboard');
    await expect(aside).toContainText('My Cases');
    await expect(aside).toContainText('Experts');

    // Command Palette (Ctrl+K) opens & closes cleanly
    await page.getByTestId('sidebar-cmdk-trigger').click();
    await expect(page.getByTestId('command-palette')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('command-palette')).toBeHidden();

    // Sidebar collapse -> width shrinks to 64px, expand -> returns to 240px with labels
    const expandedWidth = (await aside.boundingBox()).width;
    expect(expandedWidth).toBeGreaterThanOrEqual(230);

    await aside.locator('button[title*="sidebar" i]').click();
    await page.waitForTimeout(260);
    const collapsedWidth = (await aside.boundingBox()).width;
    expect(collapsedWidth).toBeLessThanOrEqual(72);

    await aside.locator('button[title*="sidebar" i]').click();
    await page.waitForTimeout(260);
    await expect(aside).toContainText('My Cases');

    // Open New Case Wizard — verify Sidebar labels & URL #/cases/new + browser Back
    await page.getByRole('button', { name: /New Case/i }).click();
    await expect(page).toHaveURL(/#\/cases\/new$/);
    await expect(page.locator('aside')).toContainText('My Cases');
    await expect(page.locator('aside')).toContainText('Experts');
    await expect(page.locator('h1')).toContainText(/Create New Case/i);

    await page.goBack();
    await expect(page).toHaveURL(/#\/dashboard$/);
  });

  test('Google OAuth callback routes new users to Complete Profile and then into Creator Dashboard', async ({ page }) => {
    const newGoogleUser = {
      id: 'u-google-1',
      name: 'Thabed Google',
      email: 'thabed@gmail.com',
      institution: 'Google Account',
      role: 'creator',
      default_method: 'AHP',
    };
    await mockWebApi(page, newGoogleUser);
    await page.goto('/DecideAI.html#googleToken=fake-google-jwt&newUser=1');

    // Hash should be cleaned and CompleteProfile screen should appear automatically
    await expect(page.getByTestId('complete-profile-screen')).toBeVisible({ timeout: 15000 });
    await expect(page).not.toHaveURL(/googleToken=/);
    await expect(page.getByTestId('complete-profile-screen')).toContainText('thabed@gmail.com');

    // Fill institution + password and submit
    const inputs = page.locator('[data-testid="complete-profile-screen"] input');
    await inputs.nth(1).fill('IPB University');
    await inputs.nth(2).fill('secret123');
    await inputs.nth(3).fill('secret123');
    await page.getByTestId('btn-complete-profile-submit').click();

    // Should navigate into Creator Dashboard
    await expect(page.locator('aside')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('aside')).toContainText('My Cases');
  });

  test('Wizard Step 3 supports Manual Entry by Creator with real-time Live Score & CR updates', async ({ page }) => {
    await mockWebApi(page, MOCK_CREATOR);
    await page.goto('/DecideAI.html#/cases/new');

    // Step 1: Case Info
    await expect(page.locator('h1')).toContainText(/Create New Case/i, { timeout: 15000 });
    await page.locator('input').first().fill('Campus Transport Priority');
    const dtInput = page.locator('input[type="datetime-local"], input[type="date"]').first();
    const dtType = await dtInput.getAttribute('type');
    await dtInput.fill(dtType === 'datetime-local' ? '2027-12-31T23:59' : '2027-12-31');
    await page.getByRole('button', { name: /Next/i }).click();

    // Step 2: Hierarchy — add 2 criteria & 2 alternatives
    await expect(page.getByText(/Step 2 of 4/i)).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /Add Criterion/i }).click();
    await page.getByRole('button', { name: /Add Criterion/i }).click();
    await page.getByRole('button', { name: /Add Alternative/i }).click();
    await page.getByRole('button', { name: /Add Alternative/i }).click();
    await page.getByRole('button', { name: /Next/i }).click();

    // Step 3: Switch from Invite Experts to Manual Entry
    await expect(page.getByTestId('wizard-mode-manual')).toBeVisible();
    await page.getByTestId('wizard-mode-manual').click();
    await expect(page.getByTestId('wizard-direct-entry')).toBeVisible();

    // Add manual expert without email
    await page.getByTestId('direct-expert-name').fill('Prof. Hendra');
    await page.getByTestId('direct-expert-institution').fill('IPB University');
    await page.getByTestId('btn-add-direct-expert').click();

    // Live Score & CR panel must appear
    const livePanel = page.getByTestId('live-score-panel');
    await expect(livePanel).toBeVisible();
    await expect(page.getByTestId('live-cr-value')).toBeVisible();

    const beforeText = await livePanel.textContent();
    // Click intensity 7 on pair (0, 1) and verify live scores update immediately
    await page.getByTestId('direct-scale-0-1-7').click();
    await expect(async () => {
      const afterText = await livePanel.textContent();
      expect(afterText).not.toBe(beforeText);
    }).toPass();
  });

  test('Quick Launch pre-selects Fuzzy AHP and Use Template pre-fills Wizard fields & hierarchy', async ({ page }) => {
    await mockWebApi(page, MOCK_CREATOR);
    await page.goto('/DecideAI.html#/dashboard');
    await expect(page.getByTestId('creator-command-center')).toBeVisible({ timeout: 15000 });

    // 1. Click Fuzzy AHP in Quick Launch Method -> radio must be pre-selected
    await page.getByRole('button', { name: /Fuzzy AHP \(TFN\)/i }).click();
    await expect(page.locator('h1')).toContainText(/Create New Case/i);
    await expect(page.locator('input[type="radio"]:checked').locator('..')).toContainText(/Fuzzy AHP/i);

    // 2. Go to Template Library -> click Use Template on ERP -> fields & Step 2 criteria must be pre-filled
    await page.locator('aside').getByRole('button', { name: /Template Library/i }).click();
    await page.getByTestId('use-template-erp').click();
    await expect(page.locator('h1')).toContainText(/Create New Case/i);
    await expect(page.locator('input').first()).toHaveValue(/ERP/i);
    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByText(/Step 2 of 4/i)).toBeVisible();
    await expect(page.locator('input[value="Total Cost of Ownership"]')).toBeVisible();
  });

  test('Manual Entry publish saves facilitator judgments and immediately displays aggregated results & case history', async ({ page }) => {
    let facilitatorCalled = 0;
    const savedCases = [...MOCK_CASES];
    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.endsWith('/users/me')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_CREATOR }) });
      if (url.endsWith('/methods')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [{ code: 'AHP', label: 'AHP', description: 'AHP', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 }] }) });
      if (url.endsWith('/experts') && method === 'POST') return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: { id: 'exp-manual-1', name: 'Dr. Manual', email: 'dr.manual@manual.thinkdecision.app' } }) });
      if (url.endsWith('/cases/publish') && method === 'POST') {
        const body = route.request().postDataJSON();
        const created = {
          id: 'case-manual-99',
          name: body.name,
          description: body.description || '',
          method: 'AHP',
          status: 'active',
          deadline: body.deadline,
          criteria: (body.criteria || []).map((c, i) => ({ id: `db-c-${i}`, name: c.name, level: 1 })),
          alternatives: (body.alternatives || []).map((a, i) => ({ id: `db-a-${i}`, name: a.name })),
          experts: (body.experts || []).map((e, i) => ({ expert_id: `exp-manual-${i + 1}`, weight: 1, status: 'invited', users: { id: `exp-manual-${i + 1}`, name: e.name, email: e.email } })),
          expertsCount: (body.experts || []).length,
          totalExperts: (body.experts || []).length,
          completedExperts: (body.experts || []).length,
          progress: 100,
        };
        savedCases.unshift(created);
        return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: created, invited: (body.experts || []).map(e => e.email), failed: [] }) });
      }
      if (url.includes('/facilitator-judgments') && method === 'POST') {
        facilitatorCalled++;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { levelsSaved: 3, avgCr: 0.02, entryMode: 'facilitator_entered' } }) });
      }
      if (url.endsWith('/cases/case-manual-99') && method === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: savedCases[0] }) });
      }
      if (url.includes('/results/case-manual-99')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            status: facilitatorCalled > 0 ? 'completed' : 'waiting',
            data: {
              caseId: 'case-manual-99',
              caseName: 'Manual Publish E2E',
              method: 'AHP',
              totalExperts: 1,
              completedExperts: facilitatorCalled > 0 ? 1 : 0,
              consistencyRatio: 0.02,
              criteriaWeights: [{ id: 'db-c-0', name: 'Cost', weight: 0.75 }, { id: 'db-c-1', name: 'Quality', weight: 0.25 }],
              alternativeScores: [{ id: 'db-a-0', name: 'Option A', score: 0.68 }, { id: 'db-a-1', name: 'Option B', score: 0.32 }],
              recommendation: { id: 'db-a-0', name: 'Option A', score: 0.68 },
              experts: [{ id: 'exp-manual-1', name: 'Dr. Manual', cr: 0.02, status: 'completed' }],
            },
          }),
        });
      }
      if (url.includes('/cases') && method === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: savedCases }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.goto('/DecideAI.html#/cases/new');
    await expect(page.locator('h1')).toContainText(/Create New Case/i, { timeout: 15000 });
    await page.locator('input').first().fill('Manual Publish E2E');
    const dtInput = page.locator('input[type="datetime-local"], input[type="date"]').first();
    await dtInput.fill((await dtInput.getAttribute('type')) === 'datetime-local' ? '2027-12-31T23:59' : '2027-12-31');
    await page.getByRole('button', { name: /Next/i }).click();

    await page.getByRole('button', { name: /Add Criterion/i }).click();
    await page.getByRole('button', { name: /Add Criterion/i }).click();
    await page.getByRole('button', { name: /Add Alternative/i }).click();
    await page.getByRole('button', { name: /Add Alternative/i }).click();
    await page.getByRole('button', { name: /Next/i }).click();

    await page.getByTestId('wizard-mode-manual').click();
    await page.getByTestId('direct-expert-name').fill('Dr. Manual');
    await page.getByTestId('btn-add-direct-expert').click();
    await page.getByTestId('direct-scale-right-0-1-5').click();
    await page.getByRole('button', { name: /Next/i }).click();

    // Publish (Manual Entry button should read "Publish", NOT "Publish to N Expert")
    const pubBtn = page.getByTestId('btn-wizard-publish');
    await expect(pubBtn).toHaveText(/^Publish$/i);
    await pubBtn.click();
    await page.getByRole('button', { name: /Publish Now/i }).last().click();

    // Must save facilitator judgments and immediately show aggregated results (NOT Waiting!)
    await expect(page).toHaveURL(/#\/cases\/case-manual-99\/results$/, { timeout: 10000 });
    expect(facilitatorCalled).toBe(1);
    await expect(page.getByText(/Option A/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Waiting for Expert Judgments/i)).toBeHidden();

    // Navigate back to My Cases -> newly published case must appear in history!
    await page.locator('aside').getByRole('button', { name: /My Cases/i }).click();
    await expect(page).toHaveURL(/#\/cases$/, { timeout: 10000 });
    await expect(page.getByText('Manual Publish E2E').first()).toBeVisible({ timeout: 10000 });
  });
});
