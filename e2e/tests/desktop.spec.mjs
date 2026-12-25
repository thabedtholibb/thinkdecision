import { test, expect } from '../fixtures.mjs';

// Injects a deterministic mock of Tauri v2's __TAURI_INTERNALS__.invoke
// backed by an in-memory SQLite-equivalent store so we can E2E-test the
// entire Desktop Vite bundle (offline mode, .tdec export, LAN FGD, Sidebar, TrueFocus).
async function injectTauriMock(page) {
  await page.addInitScript(() => {
    const state = {
      profile: {
        id: 'local-user-1',
        name: 'Local Researcher',
        email: 'local@thinkdecision.app',
        institution: 'Local Workspace',
        role: 'creator',
        default_method: 'AHP',
        is_local_profile: true,
      },
      cases: [
        {
          id: 'local-case-1',
          creator_id: 'local-user-1',
          name: 'Supplier Selection AHP',
          description: 'Offline SQLite test case',
          objective: 'Choose best supplier',
          goal_name: 'Supplier Selection AHP',
          method: 'AHP',
          status: 'active',
          deadline: '2026-12-31T23:59:00Z',
          method_config: {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          totalExperts: 1,
          completedExperts: 0,
          collaboration_mode: 'offline',
          criteria: [
            { id: 'c1', name: 'Price', level: 1 },
            { id: 'c2', name: 'Quality', level: 1 },
          ],
          alternatives: [
            { id: 'a1', name: 'Vendor A' },
            { id: 'a2', name: 'Vendor B' },
          ],
          dependencies: [],
          experts: [
            {
              expert_id: 'exp-1',
              name: 'Dr. Senior Expert',
              email: 'senior@inst.edu',
              institution: 'IPB',
              weight: 1.0,
              status: 'invited',
              entry_mode: 'self_submitted',
              collection_method: 'direct',
            },
          ],
        },
      ],
      lanActive: false,
    };

    window.__TAURI_INTERNALS__ = {
      invoke: async (cmd, args = {}) => {
        switch (cmd) {
          case 'cmd_get_local_profile':
            return state.profile;
          case 'cmd_switch_local_role':
            state.profile = { ...state.profile, role: args.role || 'creator' };
            return state.profile;
          case 'cmd_list_methods':
            return [
              { code: 'AHP', label: 'AHP', description: 'Analytic Hierarchy Process', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
              { code: 'ANP', label: 'ANP', description: 'Analytic Network Process', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
              { code: 'FUZZY_AHP', label: 'Fuzzy AHP', description: 'Fuzzy AHP', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
              { code: 'FUZZY_ANP', label: 'Fuzzy ANP', description: 'Fuzzy ANP', is_selectable: true, structure_tier: 'two_tier', max_elements: 20 },
              { code: 'ISM', label: 'ISM', description: 'Interpretive Structural Modelling', is_selectable: true, structure_tier: 'single_tier', max_elements: 40 },
            ];
          case 'cmd_list_cases':
            return state.cases;
          case 'cmd_get_case_detail':
            return state.cases.find((c) => c.id === args.caseId) || state.cases[0];
          case 'cmd_create_case': {
            const c = { id: `local-case-${state.cases.length + 1}`, ...args.input, totalExperts: 0, completedExperts: 0, status: 'active' };
            state.cases.unshift(c);
            return c;
          }
          case 'cmd_list_experts':
            return [];
          case 'cmd_export_case_package':
            return JSON.stringify({ schema_version: 1, case_id: args.caseId, checksum_sha256: 'deadbeef' });
          case 'cmd_start_lan_session':
            state.lanActive = true;
            return { url: `http://192.168.1.42:${args.port || 8787}`, case_id: args.caseId, port: args.port || 8787 };
          case 'cmd_stop_lan_session':
            state.lanActive = false;
            return null;
          case 'cmd_save_file':
            return `C:\\Users\\Test\\Downloads\\${args.filename || 'file.csv'}`;
          case 'cmd_save_facilitator_judgments': {
            const c = state.cases.find((x) => x.id === args.caseId);
            const exp = c?.experts?.find((e) => e.expert_id === args.expertId);
            if (exp) {
              exp.status = args.input?.submit ? 'completed' : 'in_progress';
              exp.entry_mode = 'facilitator_entered';
              exp.collection_method = args.input?.collectionMethod || 'interview';
              exp.facilitator_notes = args.input?.notes || null;
            }
            return args.input?.judgmentsByLevel?.length || 0;
          }
          default:
            return null;
        }
      },
    };
  });
}

test.describe('Desktop Version (Vite + Tauri IPC Mock)', () => {
  test('renders Landing cleanly without Download Card and TrueFocus does not overlap hero card', async ({ page, pageErrors }) => {
    await injectTauriMock(page);
    await page.goto('/');

    // Main app mounted (not blank white!)
    await expect(page.getByRole('button', { name: /Sign in as Case Creator/i })).toBeVisible();

    // Desktop Download Card must be hidden inside Tauri desktop
    await expect(page.getByTestId('desktop-download-card')).toHaveCount(0);

    // TrueFocus CSS loaded: words have flex-wrap and do not collide with workflow card
    const wordsContainer = page.locator('.true-focus-words');
    await expect(wordsContainer).toBeVisible();
    const flexWrap = await wordsContainer.evaluate((el) => getComputedStyle(el).flexWrap);
    expect(flexWrap).toBe('wrap');

    const h1Box = await page.locator('h1').boundingBox();
    const cardBox = await page.locator('main .anim-float').boundingBox();
    expect(h1Box.x + h1Box.width).toBeLessThanOrEqual(cardBox.x + 20);
  });

  test('Desktop Collaboration Hub works (Offline .tdec + Local LAN FGD) and Sidebar animates cleanly', async ({ page, pageErrors }) => {
    await injectTauriMock(page);
    await page.goto('/');

    // Enter Creator flow in Local SQLite mode via one-click Offline Workspace button (no fake email/password form)
    await page.getByRole('button', { name: /Sign in as Case Creator/i }).click();
    await expect(page.getByTestId('offline-login-box')).toBeVisible();
    // Verify switching to Online reveals Email/Password + Google Sign-In, then enter local workspace
    await page.getByTestId('btn-switch-online-login').click();
    await expect(page.getByTestId('btn-google-login')).toBeVisible();
    await page.evaluate(() => window.desktopService.setMode('local'));
    await page.getByRole('link', { name: /Back to home/i }).click();
    await expect(page.getByRole('button', { name: /Sign in as Expert/i })).toBeVisible();
    await page.getByRole('button', { name: /Sign in as Case Creator/i }).click();
    await page.getByTestId('btn-enter-local-workspace').click();

    // Dashboard renders local SQLite case & intact Sidebar
    await expect(page.getByText('Supplier Selection AHP')).toBeVisible();
    const aside = page.locator('aside');
    await expect(aside).toContainText('Dashboard');
    await expect(aside).toContainText('My Cases');

    // Open New Case Wizard and wait for screen transition to complete before toggling Sidebar
    await page.getByRole('button', { name: /New Case/i }).click();
    await expect(page.locator('h1')).toContainText(/Create New Case/i);
    await expect(page.locator('aside')).toContainText('My Cases');
    const toggleBtn = page.locator('aside button[title*="sidebar" i]');
    await toggleBtn.click();
    await page.waitForTimeout(260);
    expect((await page.locator('aside').boundingBox()).width).toBeLessThanOrEqual(72);
    await toggleBtn.click();
    await page.waitForTimeout(260);
    await expect(page.locator('aside')).toContainText('My Cases');

    // Open Desktop Collaboration Hub pill
    await page.getByRole('button', { name: /Local SQLite \(Offline\)/i }).click();
    await expect(page.getByText('Desktop Collaboration Hub')).toBeVisible();

    // Start & Stop Local LAN FGD session
    await page.getByRole('button', { name: /Start Local Session/i }).click();
    await expect(page.getByText('http://192.168.1.42:8787', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Stop Session/i }).click();
    await expect(page.getByText('LAN session stopped.')).toBeVisible();

    // Close hub
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByText('Desktop Collaboration Hub')).toBeHidden();
  });

  test('Facilitator Mode, Printable Questionnaire, and Excel/CSV Import work end-to-end', async ({ page, pageErrors }) => {
    await injectTauriMock(page);
    await page.goto('/');

    // Enter Creator dashboard in local SQLite mode via one-click Offline Workspace button
    await page.getByRole('button', { name: /Sign in as Case Creator/i }).click();
    await page.getByTestId('btn-enter-local-workspace').click();

    // Open CaseDetail via the Invite / Manage Experts button on the case card
    await page.getByRole('button', { name: /^Invite$/i }).first().click();
    await expect(page.getByTestId('btn-printable-questionnaire')).toBeVisible();
    await expect(page.getByTestId('btn-excel-template')).toBeVisible();

    // Open Facilitator / Excel Input modal for Dr. Senior Expert
    await page.getByTestId('btn-facilitator-input').first().click();
    await expect(page.getByTestId('facilitator-modal')).toBeVisible();

    // Import semicolon-delimited CSV (Indonesian Excel format)
    const csvContent = [
      'level_id;level_label;item_a;item_b;dominant_side;intensity_1_to_9',
      'crit;Criteria vs Goal;Price;Quality;A;3',
      'alt-c1;Alternatives · Price;Vendor A;Vendor B;B;5',
      'alt-c2;Alternatives · Quality;Vendor A;Vendor B;A;2',
    ].join('\r\n');
    await page.getByTestId('facilitator-csv-input').setInputFiles({
      name: 'expert_senior.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvContent, 'utf8'),
    });

    await expect(page.getByText(/Imported 3 judgment row\(s\)/i)).toBeVisible();

    // Submit on behalf of expert and verify provenance badge appears on CaseDetail
    await page.getByTestId('facilitator-submit-btn').click();
    await expect(page.getByTestId('facilitator-modal')).toBeHidden();
    await expect(page.getByTestId('provenance-badge')).toContainText(/Facilitator · excel_import/i);
  });
});
