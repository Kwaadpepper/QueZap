import { expect, test } from '@playwright/test'

import {
  attachErrorTracker,
  createMobileStudent,
  createValidPngBuffer,
  expectImageRendered,
  loginAsAdminUi,
} from './helpers/quezap-e2e.helpers'

const SCREENSHOT_DIR = process.env['E2E_SCREENSHOT_DIR'] || ''

async function captureIfRequested(
  page: import('@playwright/test').Page,
  filename: string,
  fullPage = false,
): Promise<void> {
  if (!SCREENSHOT_DIR) {
    return
  }
  await page.screenshot({ path: `${SCREENSHOT_DIR}/${filename}`, fullPage })
}

test.describe('06 - QueZap v3.1 (Botanical Logo, 2-Image Gallery & Zoom, Score Transition, Mobile Report)', () => {
  test('Botanical logo renders cleanly on home and navbar', async ({ browser, baseURL }) => {
    const base = baseURL || 'http://localhost:8000'
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    const tracker = attachErrorTracker(page, 'brand-logo')

    await page.goto(`${base}/`)
    await page.waitForLoadState('networkidle')

    const brandLogos = page.locator('quizz-brand-logo')
    const count = await brandLogos.count()
    expect(count, 'Expected botanical logo on navbar and hero').toBeGreaterThanOrEqual(2)

    for (let i = 0; i < count; i++) {
      const logo = brandLogos.nth(i)
      const markSvg = logo.locator('svg[viewBox="0 0 64 64"]')
      await expect(markSvg).toBeVisible()
      const box = await markSvg.boundingBox()
      expect(box).not.toBeNull()
      expect(box!.width).toBeGreaterThanOrEqual(20)
      expect(box!.height).toBeGreaterThanOrEqual(20)
      const pathCount = await markSvg.locator('path').count()
      expect(pathCount, 'Botanical mark SVG must contain sprout, leaves, roots, bubble & ? paths').toBe(9)
    }

    // Verify wordmark SVG is also visible in lockup/hero
    const wordmarkSvgs = page.locator('quizz-brand-logo svg[viewBox="0 0 216 56"]')
    expect(await wordmarkSvgs.count()).toBeGreaterThanOrEqual(2)
    await expect(wordmarkSvgs.first()).toBeVisible()

    // Verify no double scroll on public home page
    const scrollCheck = await page.evaluate(() => {
      const root = document.querySelector('quizz-root')
      const style = root ? getComputedStyle(root) : null
      return {
        rootOverflowY: style?.overflowY ?? '',
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }
    })
    expect(scrollCheck.rootOverflowY).not.toBe('auto')
    expect(scrollCheck.rootOverflowY).not.toBe('scroll')
    expect(scrollCheck.scrollWidth).toBeLessThanOrEqual(scrollCheck.innerWidth)

    await captureIfRequested(page, 'v31-home-botanical-logo.png', false)

    tracker.assertNoErrors()
    await context.close()
  })

  test('2-image question editor, Host & Mobile 0-scroll gallery + 1-tap zoom, animated score transition, and mobile report', async ({ browser, baseURL }) => {
    test.setTimeout(120000)
    const base = baseURL || 'http://localhost:8000'

    const hostContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true })
    const hostPage = await hostContext.newPage()
    const hostTracker = attachErrorTracker(hostPage, 'host-v31')

    await loginAsAdminUi(hostPage, base)
    await hostPage.goto(`${base}/admin/quezaps/create`)
    await hostPage.waitForSelector('quizz-quezap-editor', { timeout: 15000 })

    // 1. Create a 2-image question in editor
    await hostPage.locator('quizz-title-editor .p-inplace-display').click()
    const titleInput = hostPage.locator('quizz-title-editor input')
    await titleInput.fill(`Quiz v3.1 Dual Media ${Date.now() % 100000}`)
    await titleInput.press('Enter')

    await hostPage.locator('quizz-phrase-editor .p-inplace-display').click()
    const phraseInput = hostPage.locator('quizz-phrase-editor input')
    await phraseInput.fill('Compare ces deux illustrations botaniques : laquelle est la bonne ?')
    await phraseInput.press('Enter')

    const answerInputs = hostPage.locator('quizz-answer quizz-phrase-input textarea')
    await answerInputs.nth(0).fill('Illustration A')
    await answerInputs.nth(1).fill('Illustration B')
    await hostPage.locator('quizz-answer quizz-answer-correctness input[type="checkbox"]').first().click()

    // Upload image 1
    const firstFileInput = hostPage.locator('quizz-question-editor > div > main p-fileupload input[type="file"]').first()
    const upload1Promise = hostPage.waitForResponse(
      res => res.url().includes('/apiv1/pictures/upload') && res.request().method() === 'POST',
    )
    await firstFileInput.setInputFiles({
      name: 'botanical-1.png',
      mimeType: 'image/png',
      buffer: createValidPngBuffer(220, 140),
    })
    expect([200, 201]).toContain((await upload1Promise).status())

    // Secondary "+ 2e image" slot must appear
    const secondarySlot = hostPage.locator('[data-testid="secondary-picture-upload-slot"]')
    await expect(secondarySlot).toBeVisible({ timeout: 10000 })

    // Upload image 2 (distinct pixel dimensions & content so WebP hash differs from image 1)
    const secondFileInput = secondarySlot.locator('input[type="file"]')
    const upload2Promise = hostPage.waitForResponse(
      res => res.url().includes('/apiv1/pictures/upload') && res.request().method() === 'POST',
    )
    const img2Buf = createValidPngBuffer(160, 200)
    await secondFileInput.setInputFiles({
      name: 'botanical-2.png',
      mimeType: 'image/png',
      buffer: img2Buf,
    })
    const upload2Res = await upload2Promise
    expect([200, 201]).toContain(upload2Res.status())

    // Dual-image container with badges 1 & 2 and swap button must be visible
    await expect(hostPage.locator('[data-testid="dual-question-images"]')).toBeVisible({ timeout: 10000 })
    await expect(hostPage.locator('[data-testid="picture-badge-1"]')).toHaveText('1')
    await expect(hostPage.locator('[data-testid="picture-badge-2"]')).toHaveText('2')
    await expect(hostPage.locator('[data-testid="swap-pictures-btn"]')).toBeVisible()

    // Verify swap changes order without error
    const beforeFirstSrc = await hostPage.locator('quizz-question-editor img[alt="Image de la question"]').getAttribute('src')
    const beforeSecondSrc = await hostPage.locator('quizz-question-editor img[alt="Seconde image de la question"]').getAttribute('src')
    expect(beforeFirstSrc).toBeTruthy()
    expect(beforeSecondSrc).toBeTruthy()
    expect(beforeFirstSrc).not.toBe(beforeSecondSrc)
    await hostPage.locator('[data-testid="swap-pictures-btn"]').click()
    await expect(hostPage.locator('quizz-question-editor img[alt="Image de la question"]')).toHaveAttribute('src', beforeSecondSrc!)
    await expect(hostPage.locator('quizz-question-editor img[alt="Seconde image de la question"]')).toHaveAttribute('src', beforeFirstSrc!)

    // Save QueZap
    const savePromise = hostPage.waitForResponse(
      res => res.url().includes('/apiv1/quezaps') && res.request().method() === 'POST',
    )
    await hostPage.getByRole('button', { name: 'Enregistrer' }).click()
    expect([200, 201]).toContain((await savePromise).status())

    // 2. Launch live session directly from editor
    const [presenterPage] = await Promise.all([
      hostContext.waitForEvent('page'),
      hostPage.getByRole('button', { name: /Lancer en direct/i }).click(),
    ])
    const presenterTracker = attachErrorTracker(presenterPage, 'presenter-v31')
    await presenterPage.waitForURL(/\/admin\/sessions\/.*\/present/, { timeout: 15000 })
    await presenterPage.waitForSelector('.glow-pin', { timeout: 15000 })
    const pin = (await presenterPage.locator('.glow-pin').innerText()).trim()
    const sessionUrlMatch = presenterPage.url().match(/\/admin\/sessions\/([^/]+)\/present/)
    expect(sessionUrlMatch).not.toBeNull()
    const sessionId = sessionUrlMatch![1]

    // Verify zero YouTube scripts on student pages when joining
    const student1 = await createMobileStudent(browser, base, pin, 'Alice')
    const student2 = await createMobileStudent(browser, base, pin, 'Bastien')

    const studentYoutubeScripts = await student1.page.evaluate(() =>
      [...document.querySelectorAll('script[src], iframe[src]')]
        .map(el => el.getAttribute('src') ?? '')
        .filter(src => src.toLowerCase().includes('youtube')),
    )
    expect(studentYoutubeScripts).toEqual([])

    await expect(presenterPage.locator('body')).toContainText('2')
    await presenterPage.getByRole('button', { name: /Démarrer le quiz/i }).click()

    // 3. Assert 2 images render on Host & Mobile
    const hostImages = presenterPage.locator('quizz-question-media-gallery img')
    await expect(hostImages).toHaveCount(2, { timeout: 15000 })
    await expectImageRendered(hostImages.nth(0), 60, 60)
    await expectImageRendered(hostImages.nth(1), 60, 60)

    const studentImages = student1.page.locator('quizz-question-media-gallery img')
    await expect(studentImages).toHaveCount(2, { timeout: 15000 })
    await expectImageRendered(studentImages.nth(0), 50, 50)
    await expectImageRendered(studentImages.nth(1), 50, 50)

    // Assert 0 vertical & 0 horizontal scroll on mobile 390x844
    const mobileOverflow = await student1.page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(mobileOverflow.innerWidth)
    expect(mobileOverflow.scrollHeight).toBeLessThanOrEqual(mobileOverflow.innerHeight + 2)

    await captureIfRequested(student1.page, 'v31-mobile-two-images.png', false)

    // 4. Test 1-tap fullscreen zoom open & close on student mobile
    await student1.page.locator('quizz-question-media-gallery button').first().click()
    const zoomDialog = student1.page.locator('quizz-question-media-gallery [role="dialog"]')
    await expect(zoomDialog).toBeVisible({ timeout: 5000 })
    await expectImageRendered(zoomDialog.locator('img'), 100, 80)

    await captureIfRequested(student1.page, 'v31-mobile-two-images-zoom.png', false)

    // 1 second tap anywhere on the overlay closes immediately
    await zoomDialog.click()
    await expect(zoomDialog).toBeHidden({ timeout: 5000 })

    // 5. Students answer (Alice right, Bastien wrong) -> Reveal -> Leaderboard
    await student1.page.locator('quizz-question-answer').nth(0).click()
    await student2.page.locator('quizz-question-answer').nth(1).click()

    await presenterPage.getByRole('button', { name: /Révéler les réponses/i }).click()
    await expect(presenterPage.locator('body')).toContainText(/Bonne réponse révélée/i)

    // Trigger intermediate leaderboard so score/rank transition stats arrive on student mobile
    const leaderboardBtn = presenterPage.getByRole('button', { name: /Classement/i })
    if (await leaderboardBtn.isVisible().catch(() => false)) {
      await leaderboardBtn.click()
    }

    // 6. Verify inter-question animated score/progress/rank transition card on student mobile
    const scoreCard = student1.page.locator('quizz-score-transition-card')
    await expect(scoreCard).toBeVisible({ timeout: 15000 })
    await expect(scoreCard).toContainText(/Question 1 \/ 1/)
    await expect(scoreCard).toContainText(/#1 \/ 2/)
    await expect(scoreCard).toContainText(/pts/i)
    await expect(scoreCard).toContainText(/En tête du classement/i)

    // Allow rAF counter animation (~650ms) to finish before screenshot
    await student1.page.waitForTimeout(800)
    await captureIfRequested(student1.page, 'v31-mobile-score-transition.png', false)

    // End session via Final Podium
    await presenterPage.getByRole('button', { name: /Afficher le Podium Final/i }).click()
    await expect(presenterPage.locator('body')).toContainText('PODIUM DE LA CLASSE')

    // 7. Mobile session report at 390x844: verify NO double vertical scroll, scale switcher, distribution, 2 images
    const mobileAdminContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const mobileReportPage = await mobileAdminContext.newPage()
    const mobileReportTracker = attachErrorTracker(mobileReportPage, 'mobile-report')

    await loginAsAdminUi(mobileReportPage, base)
    await mobileReportPage.goto(`${base}/admin/sessions/${sessionId}/report`)
    await expect(mobileReportPage.locator('body')).toContainText('Session terminée', { timeout: 15000 })

    // Assert NO double vertical scroll (quizz-root is NOT an independent scroll container & no horizontal overflow)
    const reportScrollMetrics = await mobileReportPage.evaluate(() => {
      const root = document.querySelector('quizz-root')
      const rootStyle = root ? getComputedStyle(root) : null
      const rootRect = root ? root.getBoundingClientRect() : null
      const htmlStyle = getComputedStyle(document.documentElement)
      return {
        rootOverflowY: rootStyle?.overflowY ?? '',
        rootScrollHeight: root?.scrollHeight ?? 0,
        rootClientHeight: root?.clientHeight ?? 0,
        rootHeight: rootRect?.height ?? 0,
        docScrollHeight: document.documentElement.scrollHeight,
        htmlHeight: htmlStyle.height,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }
    })
    expect(reportScrollMetrics.rootOverflowY).not.toBe('auto')
    expect(reportScrollMetrics.rootOverflowY).not.toBe('scroll')
    expect(Math.abs(reportScrollMetrics.rootScrollHeight - reportScrollMetrics.rootClientHeight)).toBeLessThanOrEqual(2)
    expect(reportScrollMetrics.scrollWidth).toBeLessThanOrEqual(reportScrollMetrics.innerWidth)

    // Default /20 scale & KPI mean grade
    await expect(mobileReportPage.locator('[data-testid="scale-btn-20"]')).toHaveAttribute('aria-pressed', 'true')
    await expect(mobileReportPage.locator('[data-testid="kpi-mean-grade"]')).toContainText('/ 20')
    await expect(mobileReportPage.locator('[data-testid="grade-distribution-chart"]')).toBeVisible()
    await expect(mobileReportPage.locator('[data-testid="grade-distribution-chart"]')).toContainText('Répartition des notes (/20)')

    await captureIfRequested(mobileReportPage, 'v31-mobile-session-report-20.png', false)

    // Switch scale to /10 and /100
    await mobileReportPage.locator('[data-testid="scale-btn-10"]').click()
    await expect(mobileReportPage.locator('[data-testid="scale-btn-10"]')).toHaveAttribute('aria-pressed', 'true')
    await expect(mobileReportPage.locator('[data-testid="kpi-mean-grade"]')).toContainText('/ 10')
    await expect(mobileReportPage.locator('[data-testid="grade-distribution-chart"]')).toContainText('Répartition des notes (/10)')

    await mobileReportPage.locator('[data-testid="scale-btn-100"]').click()
    await expect(mobileReportPage.locator('[data-testid="scale-btn-100"]')).toHaveAttribute('aria-pressed', 'true')
    await expect(mobileReportPage.locator('[data-testid="kpi-mean-grade"]')).toContainText('/ 100')
    await expect(mobileReportPage.locator('[data-testid="grade-distribution-chart"]')).toContainText('Répartition des notes (/100)')

    // Switch back to /20
    await mobileReportPage.locator('[data-testid="scale-btn-20"]').click()

    // Assert 2 images rendered in question analysis
    const reportImages = mobileReportPage.locator('[data-testid="question-report-images"] img')
    await expect(reportImages).toHaveCount(2, { timeout: 10000 })
    await expectImageRendered(reportImages.nth(0), 50, 50)
    await expectImageRendered(reportImages.nth(1), 50, 50)

    hostTracker.assertNoErrors()
    presenterTracker.assertNoErrors()
    student1.tracker.assertNoErrors()
    student2.tracker.assertNoErrors()
    mobileReportTracker.assertNoErrors()

    await mobileAdminContext.close()
    await student1.context.close()
    await student2.context.close()
    await hostContext.close()
  })
})
