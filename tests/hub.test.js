// Kiểm thử tự động cho CSA_SPCK (Code.gs, pure functions, bảo mật & jsdom DOM). Chạy: npm test
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8');
const gvHtml = fs.readFileSync(path.join(ROOT, 'site', 'gv.html'), 'utf8');
const gsCode = fs.readFileSync(path.join(ROOT, 'apps-script', 'Code.gs'), 'utf8');

// =========================================================
// 1. KIỂM TRA BACKEND APPS SCRIPT (apps-script/Code.gs)
// =========================================================
const gsCtx = vm.createContext({
  PropertiesService: {
    getScriptProperties: () => ({ getProperty: (k) => (k === 'TEACHER_KEY' ? 'GV-CSA-9999' : '') })
  }
});
vm.runInContext(gsCode, gsCtx);

assert.ok(!gsCode.includes('.setContent('), 'Code.gs không dùng setContent để ghi đè file');
assert.strictEqual(gsCtx.MAX_UPLOAD_BYTES, 1024 * 1024 * 1024, 'Code.gs đặt giới hạn upload 1 GB/tệp');
assert.strictEqual(gsCtx.CHUNK_SIZE_BYTES % 262144, 0, 'CHUNK_SIZE_BYTES là bội số 256 KB theo chuẩn Drive Resumable API');
['handleInitSubmitSession_', 'handleInitChunkUpload_', 'handleUploadChunk_', 'handleFinalizeSubmitWeek_'].forEach((fn) => {
  assert.ok(gsCode.includes('function ' + fn), 'Code.gs phải có hàm resumable upload ' + fn);
});
assert.ok(indexHtml.includes('MAX_FILE_MB = 1024') && indexHtml.includes('CHUNK_UPLOAD_BYTES') && indexHtml.includes('tối đa 1 GB/tệp'), 'Trang học sinh hỗ trợ upload tệp lớn 1 GB theo từng chunk');
assert.ok(gsCode.includes("ROOT_FOLDER_NAME = 'CSA_SPCK_Submissions'"), 'Code.gs dùng thư mục CSA_SPCK_Submissions');
assert.ok(gsCode.includes("TARGET_ROOT_FOLDER_ID = '17QLUqcmsLwJ1stkDYEU4sQl1X6H-nr8G'"), 'Code.gs trỏ đúng folder lớp trên Drive');
assert.ok(gsCode.includes("SUBMISSIONS_FOLDER_NAME = 'Sản phẩm cuối khóa'"), 'Code.gs điều hướng bài vào thư mục Sản phẩm cuối khóa');
assert.ok(gsCode.includes('function getSubmissionsFolder_') && gsCode.includes('studentFolderUrl: studentFolder.getUrl()'), 'Code.gs trả về link thư mục Drive riêng của từng học sinh');
assert.ok(!/^\s*(folderUrl|viewUrl)\s*:/m.test(gsCode), 'Code.gs không trả về folderUrl/viewUrl chung');
assert.ok(gsCode.includes('var initState = { f: { studentName: info.studentName } };'), 'Code.gs luôn khởi tạo hồ sơ mới sạch');

[
  'setupProject', 'xemHoacTaoMaGiaoVien', 'doGet', 'doPost',
  'handleLoadStudent_', 'handleLoadVersion_', 'handleSaveVersion_',
  'handleSubmitWeek_', 'handleGetFile_', 'handleListStudents_',
  'handleTeacherOverview_', 'handleTeacherSaveReport_',
  'capNhatBaoCaoPhuHuynh', 'evaluateWeekProgress_', 'formatParentReport_',
  'normalizeStudentName_', 'computeBaremScore_'
].forEach((fn) => {
  assert.ok(gsCode.includes('function ' + fn), 'Code.gs phải có hàm ' + fn);
});

assert.strictEqual(gsCtx.normalizeStudentName_('  Nguyễn Minh Ánh Đặng '), 'nguyen minh anh dang', 'Chuẩn hóa tiếng Việt không dấu');
assert.throws(() => gsCtx.requireTeacherKey_({ teacherKey: 'SAI' }), /không đúng/i, 'Code.gs chặn sai TEACHER_KEY');
assert.strictEqual(gsCtx.requireTeacherKey_({ teacherKey: 'GV-CSA-9999' }), true, 'Code.gs cho phép đúng TEACHER_KEY');

const evalW1Behind = gsCtx.evaluateWeekProgress_('tuan-1', { tasks: { w1t1: true } }, {}, '');
assert.strictEqual(evalW1Behind.done, 1);
assert.strictEqual(evalW1Behind.onTrack, false);
const repBehind = gsCtx.formatParentReport_({
  displayName: 'Nguyễn Minh Anh',
  courseWeek: 10,
  webWeek: 'tuan-1',
  onTrack: evalW1Behind.onTrack,
  missing: evalW1Behind.missing
});
assert.ok(repBehind.startsWith('Nguyễn Minh Anh\nMục tiêu của tuần 10 (Bài 10 · Tuần 1 (Lab10)):'), 'Đúng đầu mẫu báo cáo phụ huynh');
assert.ok(repBehind.includes('Tiến độ hiện tại: Chưa đúng tiến độ.'), 'Báo cáo có trạng thái chưa đúng tiến độ');

const evalW3Done = gsCtx.evaluateWeekProgress_('tuan-3', {
  tasks: { w3t1: true, w3t2: true, w3t3: true, w3t4: true, w3t5: true }
}, {}, 'v004 (2026-12-18)');
assert.strictEqual(evalW3Done.onTrack, true);
assert.strictEqual(evalW3Done.percent, 100);
const repDone = gsCtx.formatParentReport_({
  displayName: 'Trần Gia Bảo',
  courseWeek: 12,
  webWeek: 'tuan-3',
  onTrack: evalW3Done.onTrack,
  missing: evalW3Done.missing
});
assert.ok(repDone.includes('Tiến độ hiện tại: Đúng tiến độ.') && repDone.includes('- Không có'), 'Báo cáo khi hoàn thành đủ');

assert.strictEqual(Object.keys(gsCtx.BAREM_MAX_MAP).length, 20, 'Code.gs có đủ 20 tiêu chí Barem');
const baremFromGs = gsCtx.computeBaremScore_({ barem: { b1: 'good', b10: 'done', b17: 'good', b20: 'good' } });
assert.strictEqual(baremFromGs, 0.88, 'Code.gs tính đúng Barem: 0.25 + 0.125 + 0.25 + 0.25 = 0.88');

assert.ok(gsCode.includes('function extractStudentWorkSnapshot_') && gsCode.includes('weeks: workSnap.weeks'), 'Code.gs trả về chi tiết form học sinh trong teacher_overview');
const workSnapTest = gsCtx.extractStudentWorkSnapshot_({
  f: { projectLink: 'https://github.com/demo/spck' },
  weeks: { w1: { problem: 'Tối ưu lượt xem video', questions: 'Giờ đăng ảnh hưởng thế nào?' } },
  aiLogs: { w1: 'Đã hỏi AI giải thích cột views' }
});
assert.strictEqual(workSnapTest.projectLink, 'https://github.com/demo/spck', 'extractStudentWorkSnapshot_ lấy đúng projectLink');
assert.strictEqual(workSnapTest.weeks.w1.problem, 'Tối ưu lượt xem video', 'extractStudentWorkSnapshot_ lấy đúng weeks');
assert.strictEqual(workSnapTest.aiLogs.w1, 'Đã hỏi AI giải thích cột views', 'extractStudentWorkSnapshot_ lấy đúng aiLogs');

// =========================================================
// 2. KIỂM TRA BẢO MẬT TRÊN site/index.html
// =========================================================
assert.ok(indexHtml.includes('id="studentDriveLink"') && indexHtml.includes('id="historyDriveLink"'), 'Trang học sinh có nút link tới thư mục Drive riêng của học sinh');
assert.ok(!indexHtml.includes('gv.html') && !indexHtml.includes('teacher_overview'), 'Trang học sinh không lộ cổng giáo viên');
assert.ok(!/TEACHER_KEY|GV-[A-F0-9]{8}/.test(indexHtml), 'Trang học sinh không chứa TEACHER_KEY');
assert.ok(!indexHtml.includes('window.scrollTo({ top: 0 })'), 'Không ép cuộn về đầu trang khi chuyển tab');

// =========================================================
// 3. UNIT TEST KHỐI /*PURE*/ TRONG site/index.html
// =========================================================
const pureMatch = indexHtml.match(/\/\*PURE\*\/([\s\S]*?)\/\*ENDPURE\*\//);
assert.ok(pureMatch, 'Tìm thấy khối /*PURE*/ trong site/index.html');
const pureCode = pureMatch[1]
  .replace(/\bconst\s+/g, 'var ')
  .replace(/\blet\s+/g, 'var ');
const pCtx = vm.createContext({});
vm.runInContext(pureCode, pCtx);

// Test calcBarem: 0.00, partial, 5.00 max
const st0 = pCtx.defState();
assert.strictEqual(pCtx.calcBarem(st0).total, 0, 'Barem rỗng = 0');
st0.barem = { b1: 'good', b2: 'done', b10: 'good' }; // 0.25 + 0.125 + 0.25 = 0.625 -> 0.63
assert.strictEqual(pCtx.calcBarem(st0).total, 0.63, 'Barem tính chính xác 0.63');
const stMax = pCtx.defState();
pCtx.BAREM_GROUPS.forEach((g) => g.items.forEach((it) => { stMax.barem[it.id] = 'good'; }));
assert.strictEqual(pCtx.calcBarem(stMax).total, 5, 'Tổng tối đa 20 tiêu chí Barem = 5.00');

// Test calcProgress: 0% -> partial -> 100%
assert.strictEqual(pCtx.calcProgress(pCtx.defState()).pct, 0);
assert.strictEqual(pCtx.calcProgress(pCtx.defState()).totalTasks, 20);
assert.strictEqual(pCtx.calcProgress(pCtx.defState()).weeksRemaining, 5);
const stW1 = pCtx.defState();
pCtx.WEEKS_DATA[0].tasks.forEach((t) => { stW1.tasks[t.id] = true; });
assert.strictEqual(pCtx.calcProgress(stW1).weeksRemaining, 4, 'Hoàn tất Bài 10 còn 4 buổi');
const stFull = pCtx.defState();
pCtx.WEEKS_DATA.forEach((w) => w.tasks.forEach((t) => { stFull.tasks[t.id] = true; }));
assert.strictEqual(pCtx.calcProgress(stFull).pct, 100);
assert.strictEqual(pCtx.calcProgress(stFull).weeksRemaining, 0);

// Test analyzeR2
assert.strictEqual(pCtx.analyzeR2('').level, 'muted');
assert.strictEqual(pCtx.analyzeR2('0.82').level, 'good');
assert.strictEqual(pCtx.analyzeR2('0.55').level, 'mid');
assert.strictEqual(pCtx.analyzeR2('0.21').level, 'bad');
assert.strictEqual(pCtx.analyzeR2('abc').level, 'bad');

// Test buildFolderTree & buildDynamicPrompt & buildReportText
const stCustom = pCtx.defState();
stCustom.f.studentName = 'Nguyễn Minh Anh';
stCustom.f.projectName = 'Dự đoán điểm thi';
stCustom.weeks.w1.dataSource = 'Kaggle Students (1000 dòng)';
stCustom.weeks.w3.r2Score = '0.81';
stCustom.weeks.w3.mseScore = '11.4';
const tree = pCtx.buildFolderTree(stCustom);
assert.ok(tree.startsWith('CSA_SPCK_NguyenMinhAnh_Du_doan_diem_thi/'), 'Cấu trúc thư mục cá nhân hóa theo tên HS & đề tài');
assert.strictEqual(pCtx.PROMPTS_META.length, 8, 'Có đủ 8 prompt AI phủ từ Tuần 0 đến Bài 14');
const pr0 = pCtx.buildDynamicPrompt('p0', stCustom);
assert.ok(pr0.includes('Dự đoán điểm thi') && pr0.includes('model.pkl'), 'Prompt Tuần 0 chèn tên đề tài và nhắc model.pkl');
stCustom.weeks.w1.ds1Name = 'Student Scores Kaggle';
stCustom.weeks.w1.ds2Name = 'Sleep Habits Survey';
const pr1a = pCtx.buildDynamicPrompt('p1a', stCustom);
assert.ok(pr1a.includes('[VAI TRÒ]') && pr1a.includes('[RÀNG BUỘC]'), 'Prompt p1a dùng cấu trúc Prompt Engineering R-C-T-R');
assert.ok(pr1a.includes('Student Scores Kaggle') && pr1a.includes('Sleep Habits Survey'), 'Prompt p1a chèn danh sách 3 dataset đã nhập');
assert.ok(pr1a.includes('Kaggle Students (1000 dòng)') && pr1a.includes('câu hỏi thống kê'), 'Prompt p1a Bài 10 giải thích dữ liệu & gợi ý câu hỏi thống kê');
const pr1 = pCtx.buildDynamicPrompt('p1', stCustom);
assert.ok(pr1.includes('Dự đoán điểm thi'), 'Prompt Tuần 1 chèn tên đề tài');
const pr3 = pCtx.buildDynamicPrompt('p3', stCustom);
assert.ok(pr3.includes('0.81') && pr3.includes('11.4'), 'Prompt Tuần 3 chèn R2 & MSE');
const pr5 = pCtx.buildDynamicPrompt('p5', stCustom);
assert.ok(pr5.includes('0.81') && pr5.includes('Data Story'), 'Prompt Tuần 4 chèn R2 & Data Story');
stCustom.weeks.w5.bgkFeedback = 'Cần nêu rõ giới hạn cỡ mẫu';
const pr6 = pCtx.buildDynamicPrompt('p6', stCustom);
assert.ok(pr6.includes('[VAI TRÒ]') && pr6.includes('Barem #14') && pr6.includes('Cần nêu rõ giới hạn cỡ mẫu'), 'Prompt Bài 14 (p6) dùng cấu trúc R-C-T-R và chèn góp ý BGK');
const repTxt = pCtx.buildReportText(stCustom);
assert.ok(repTxt.includes('Nguyễn Minh Anh') && repTxt.includes('Dự đoán điểm thi'), 'Báo cáo text chứa đầy đủ thông tin');

// =========================================================
// 4. KIỂM THỬ DOM TƯƠNG TÁC (JSDOM) CHO index.html & gv.html
// =========================================================
const vc = new VirtualConsole();
const domErrors = [];
vc.on('jsdomError', (e) => domErrors.push(e.message || String(e)));

const dom = new JSDOM(indexHtml, {
  url: 'https://example.github.io/CSA_SPCK/',
  runScripts: 'dangerously',
  virtualConsole: vc
});
const doc = dom.window.document;

assert.strictEqual(domErrors.length, 0, 'site/index.html khởi chạy không lỗi JS: ' + domErrors.join('; '));
assert.strictEqual(doc.querySelectorAll('[data-week-card]').length, 1, 'Mặc định mở gọn 1 buổi (Bài 10)');
assert.ok(doc.querySelector('[data-week-card="w1"]'), 'Buổi mặc định là Bài 10 (w1)');
assert.ok(doc.querySelector('[data-wk="w1"][data-field="ds1Name"]'), 'Bài 10 có bảng so sánh 3 dataset');
assert.ok(doc.querySelector('[data-chosen-ds="1"]'), 'Bài 10 có radio chọn 1/3 dataset');
assert.ok(doc.querySelector('[data-week-card="w1"] .tier-grid'), 'Có phân hóa 2 mức Chuẩn / Nâng cao');
assert.ok(doc.querySelectorAll('[data-week-card="w1"] .stage-item').length >= 3, 'Có chia chặng theo thời gian 120 phút');
doc.querySelector('[data-week-filter="all"]').click();
assert.strictEqual(doc.querySelectorAll('[data-week-card]').length, 5, 'Chế độ Xem tất cả hiển thị đủ 5 buổi (Bài 10–14)');
assert.ok(doc.querySelector('[data-wk="w3"][data-field="codeStructure"]'), 'Bài 12 có ô quản lý source code (Barem #20)');
assert.ok(doc.querySelector('[data-wk="w4"][data-field="storyAct1"]') && doc.querySelector('[data-wk="w4"][data-field="storyAct4"]'), 'Bài 13 có đủ 4 ô Data Story');
assert.ok(doc.querySelector('[data-wk="w4"][data-field="futurePlan"]'), 'Bài 13 có ô Kế hoạch phát triển (Barem #17)');
assert.ok(doc.querySelector('[data-wk="w5"][data-field="bgkFeedback"]') && doc.querySelector('[data-wk="w5"][data-field="selfReflection"]') && doc.querySelector('[data-save-defense]'), 'Bài 14 có form góp ý BGK, tự đánh giá và nút Lưu');
assert.strictEqual(doc.querySelectorAll('.barem-row').length, 20, 'Hiển thị đủ 20 tiêu chí Barem 5/5');

// Kiểm tra Tab Trước Tuần 1 (Hướng dẫn mẫu)
const navTabs = Array.from(doc.querySelectorAll('nav.tab-nav [data-tab]'));
assert.strictEqual(navTabs[0].id, 'tab-guide', 'Tab Trước Tuần 1 nằm đầu tiên trước tab Lộ trình 4 tuần');
assert.strictEqual(navTabs[1].id, 'tab-roadmap', 'Tab Lộ trình 4 tuần đứng ngay sau tab Hướng dẫn mẫu');
assert.strictEqual(doc.querySelectorAll('#section-guide [data-guide-step]').length, 5, 'Hướng dẫn mẫu có đủ 5 bước chi tiết');
assert.ok(doc.querySelectorAll('#section-guide [data-copy-guide]').length >= 7, 'Có ít nhất 7 nút Copy lệnh/code mẫu');
assert.ok(doc.querySelectorAll('#section-guide .vsc-line').length > 20, 'Code editor VS Code có đánh số dòng');
const reqRaw = doc.getElementById('gCode2Req').dataset.rawCode;
assert.ok(reqRaw && !reqRaw.includes('>='), 'requirements.txt không ghi số phiên bản');
const uniRaw = doc.getElementById('gCode3Uni').dataset.rawCode;
const multiRaw = doc.getElementById('gCode3Multi').dataset.rawCode;
assert.ok(uniRaw.includes('mean_absolute_error') && uniRaw.includes('LinearRegression') && uniRaw.includes('joblib.dump(model, "../model.pkl")'), 'Có khung đơn biến 10 bước + joblib.dump');
assert.ok(multiRaw.includes('mean_absolute_error') && multiRaw.includes('LinearRegression') && multiRaw.includes('joblib.dump(model, "../model.pkl")'), 'Có khung đa biến 10 bước + joblib.dump');
const appRaw = doc.getElementById('gCode4App').dataset.rawCode;
assert.ok(appRaw.includes('joblib.load("model.pkl")') && appRaw.includes('st.number_input') && appRaw.includes('st.button'), 'Khung app.py đơn giản nạp model.pkl và có nút dự đoán');
assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(appRaw), 'Khung app.py không chứa icon/emoji');
doc.querySelector('[data-guide-model-tab="multi"]').click();
assert.strictEqual(doc.getElementById('gWrapMulti').hidden, false, 'Chuyển sang tab Đa biến hiển thị code đa biến');
assert.strictEqual(doc.getElementById('gWrapUni').hidden, true, 'Chuyển sang tab Đa biến ẩn code đơn biến');
const guideText = doc.getElementById('section-guide').textContent;
assert.ok(guideText.includes('CSA_SPCK_[HoTen]_[TenDeTai]/') && guideText.includes('model.pkl'), 'Hướng dẫn có cây thư mục SPCK và model.pkl');
doc.getElementById('tab-guide').click();
assert.strictEqual(doc.getElementById('section-guide').hidden, false, 'Click tab-guide hiển thị #section-guide');
assert.strictEqual(doc.getElementById('section-roadmap').hidden, true, 'Click tab-guide ẩn #section-roadmap');
doc.getElementById('tab-roadmap').click();

// Tương tác 1: Tick checkbox tuần 1 -> cập nhật % & weeksRemaining
const firstTask = doc.querySelector('input[data-task-id="w1t1"]');
firstTask.checked = true;
firstTask.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
assert.ok(doc.getElementById('progressFraction').textContent.includes('1 / 20'), 'Tick 1 việc cập nhật tiến độ 1/20');

// Tương tác 2: Bấm nút Barem "Tốt" cho tiêu chí b10 (0.25đ) -> cập nhật tổng điểm
const b10Good = doc.querySelector('[data-barem-id="b10"][data-barem-lvl="good"]');
b10Good.click();
assert.strictEqual(doc.getElementById('headerBaremScore').textContent, '0.25', 'Header cập nhật điểm Barem 0.25');
assert.strictEqual(doc.getElementById('baremTotalScore').textContent, '0.25', 'Tab Barem cập nhật điểm 0.25');

// Kiểm tra không còn tab AI đứng riêng & Prompt AI nhúng đúng từng tuần 0–4
assert.strictEqual(doc.getElementById('tab-ai'), null, 'Không còn tab Prompt AI tách riêng');
assert.strictEqual(doc.getElementById('section-ai'), null, 'Không còn section Prompt AI tách riêng');
assert.strictEqual(doc.getElementById('studentDriveLink').hidden, true, 'Link thư mục Drive ở header ẩn trước khi tải hồ sơ');
assert.strictEqual(doc.getElementById('historyDriveLink').hidden, true, 'Link thư mục Drive ở tab Hồ sơ ẩn trước khi tải hồ sơ');
assert.strictEqual(doc.getElementById('studentName').getAttribute('list'), 'studentNameList', 'Ô nhập tên có gắn datalist gợi ý tên học sinh');
assert.ok(doc.getElementById('studentNameList'), 'Tồn tại datalist #studentNameList');
assert.strictEqual(typeof dom.window.fetchStudentList, 'function', 'Có hàm fetchStudentList tải danh sách học sinh');
assert.strictEqual(typeof dom.window.isKnownStudentName, 'function', 'Có hàm isKnownStudentName kiểm tra tên học sinh đã có hồ sơ');
assert.ok(doc.getElementById('peGuideBox') && doc.getElementById('btnCopyPeTemplate'), 'Có Cẩm nang Prompt Engineering R-C-T-R và nút copy khung mẫu');
assert.ok(doc.querySelector('#section-guide [data-prompt-text="p0"]'), 'Tuần 0 có Prompt AI nhúng ngay trong hướng dẫn');
assert.ok(doc.querySelector('[data-week-card="w1"] [data-prompt-text="p1a"]'), 'Tuần 1 mặc định hiển thị Prompt hiểu dữ liệu & gợi ý câu hỏi thống kê');
doc.querySelector('[data-w1-prompt-tab="p1"]').click();
assert.ok(doc.querySelector('[data-week-card="w1"] [data-prompt-text="p1"]'), 'Tuần 1 chuyển được sang Prompt chốt Problem Statement');
assert.ok(doc.querySelector('[data-week-card="w2"] [data-prompt-text="p2"]'), 'Tuần 2 có Prompt AI riêng');
assert.ok(doc.querySelector('[data-week-card="w3"] [data-prompt-text="p3"]'), 'Tuần 3 có Prompt AI mô hình ML');
assert.ok(doc.querySelector('[data-week-card="w4"] [data-prompt-text="p5"]'), 'Tuần 4 có Prompt AI Data Story & BGK');
assert.ok(doc.querySelector('[data-week-card="w5"] [data-prompt-text="p6"]'), 'Bài 14 có Prompt AI luyện hỏi đáp & tự đánh giá');
doc.querySelector('[data-w3-prompt-tab="p4"]').click();
assert.ok(doc.querySelector('[data-week-card="w3"] [data-prompt-text="p4"]'), 'Tuần 3 chuyển được sang Prompt sửa lỗi & Streamlit Doc');
doc.querySelector('[data-w3-prompt-tab="p3"]').click();

// Kiểm tra Prompt thích ứng live khi học sinh nhập dữ liệu từng tuần
const w1Src = doc.querySelector('[data-wk="w1"][data-field="dataSource"]');
w1Src.value = 'Khảo sát thói quen ngủ (500 dòng, 6 cột)';
w1Src.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const w1Prob = doc.querySelector('[data-wk="w1"][data-field="problem"]');
w1Prob.value = 'Học sinh thiếu ngủ ảnh hưởng điểm số';
w1Prob.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
assert.ok(doc.querySelector('[data-prompt-text="p1"]').textContent.includes('Học sinh thiếu ngủ ảnh hưởng điểm số'), 'Prompt Tuần 1 (p1) thích ứng live theo Problem Statement');
const w1Ds1 = doc.querySelector('[data-wk="w1"][data-field="ds1Name"]');
w1Ds1.value = 'Dataset Thoi Quen Hoc Tap';
w1Ds1.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
doc.querySelector('[data-w1-prompt-tab="p1a"]').click();
assert.ok(doc.querySelector('[data-prompt-text="p1a"]').textContent.includes('Khảo sát thói quen ngủ (500 dòng, 6 cột)') && doc.querySelector('[data-prompt-text="p1a"]').textContent.includes('Dataset Thoi Quen Hoc Tap'), 'Prompt Bài 10 (p1a) thích ứng live theo nguồn dữ liệu và bảng 3 dataset');

const w3Feat = doc.querySelector('[data-wk="w3"][data-field="mlFeatures"]');
w3Feat.value = 'X = [GioHoc, GioNgu], y = DiemThi';
w3Feat.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const w3R2 = doc.querySelector('[data-wk="w3"][data-field="r2Score"]');
w3R2.value = '0.85';
w3R2.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const p3Live = doc.querySelector('[data-prompt-text="p3"]').textContent;
assert.ok(p3Live.includes('GioHoc, GioNgu') && p3Live.includes('0.85'), 'Prompt Tuần 3 thích ứng live theo biến X/y và R2');

const w4Story1 = doc.querySelector('[data-wk="w4"][data-field="storyAct1"]');
w4Story1.value = 'Mở đầu bằng khảo sát 200 bạn cùng lớp';
w4Story1.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const w4Future = doc.querySelector('[data-wk="w4"][data-field="futurePlan"]');
w4Future.value = 'Thu thập thêm dữ liệu học kỳ 2';
w4Future.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const p5Live = doc.querySelector('[data-prompt-text="p5"]').textContent;
assert.ok(p5Live.includes('Mở đầu bằng khảo sát 200 bạn cùng lớp') && p5Live.includes('Thu thập thêm dữ liệu học kỳ 2'), 'Prompt Bài 13 thích ứng live theo Data Story 4 hồi và Kế hoạch phát triển');

const w5Feedback = doc.querySelector('[data-wk="w5"][data-field="bgkFeedback"]');
w5Feedback.value = 'Cần thêm ví dụ thực tế khi demo Streamlit';
w5Feedback.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
assert.ok(doc.querySelector('[data-prompt-text="p6"]').textContent.includes('Cần thêm ví dụ thực tế khi demo Streamlit'), 'Prompt Bài 14 (p6) thích ứng live theo góp ý BGK');

// Tương tác 3: Chuyển tab -> tab mới hiện, tab cũ ẩn
doc.getElementById('tab-barem').click();
assert.strictEqual(doc.getElementById('section-barem').hidden, false, 'Tab Tự chấm Barem hiển thị khi click');
assert.strictEqual(doc.getElementById('section-roadmap').hidden, true, 'Tab Lộ trình ẩn khi chuyển sang Barem');

// Tương tác 4: Nhập tên & tên đề tài -> lưu localStorage
const stuInput = doc.getElementById('studentName');
stuInput.value = 'Lê Hoàng Nam';
stuInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const projInput = doc.getElementById('projectName');
projInput.value = 'Phân tích chất lượng không khí';
projInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const savedRaw = dom.window.localStorage.getItem('csa_spck_tracker_v2');
assert.ok(savedRaw && savedRaw.includes('Lê Hoàng Nam') && savedRaw.includes('Phân tích chất lượng không khí'), 'Dữ liệu học sinh lưu bền vững vào localStorage');

// Kiểm thử site/gv.html khởi chạy không lỗi JS
const gvErrors = [];
const gvVc = new VirtualConsole();
gvVc.on('jsdomError', (e) => gvErrors.push(e.message || String(e)));
const gvDom = new JSDOM(gvHtml, {
  url: 'https://example.github.io/CSA_SPCK/gv.html',
  runScripts: 'dangerously',
  virtualConsole: gvVc
});
assert.strictEqual(gvErrors.length, 0, 'site/gv.html khởi chạy không lỗi JS: ' + gvErrors.join('; '));
assert.ok(gvDom.window.document.getElementById('gvAuthBox'), 'gv.html có form đăng nhập TEACHER_KEY');
assert.strictEqual(typeof gvDom.window.__gvDebug.hydrateMissingStudentWork, 'function', 'gv.html có hàm fallback hydrateMissingStudentWork');

gvDom.window.__gvDebug.G.weekSpecs = {
  'tuan-1': { label: 'Bài 10 · Tuần 1 (Lab10)', goals: ['Mục tiêu test'] }
};
gvDom.window.__gvDebug.G.students = [{
  studentKey: 'bui-minh-hoang',
  studentName: 'bui minh hoang',
  displayName: 'Bui Minh Hoang',
  projectName: 'Dự đoán lượt xem YouTube lịch sử',
  projectLink: 'https://github.com/demo/yt-history',
  baremScore: 1.25,
  latestVersion: 'v002',
  filesCount: 1,
  hasWorkSnapshot: true,
  weeks: {
    w1: {
      chosenDataset: '2',
      ds1Name: 'Spotify Tracks',
      ds1Info: '1000 dòng',
      ds2Name: 'YouTube History Channel',
      ds2Info: '350 dòng, X=duration, y=views',
      chosenReason: 'Gần gũi và đủ cột số',
      dataSource: 'Kaggle YT History (350 dòng)',
      problem: 'Kênh lịch sử chưa biết yếu tố ảnh hưởng lượt xem',
      questions: '1. Độ dài video ảnh hưởng lượt xem?\n2. Khung giờ đăng nào tốt nhất?'
    },
    w3: {
      mlFeatures: 'X=[duration, likes], y=views',
      r2Score: '0.79',
      mseScore: '120.5',
      codeStructure: 'Tách utils.py và app.py'
    },
    w4: {
      storyAct1: 'Mở đầu bằng kênh lịch sử ít người xem',
      futurePlan: 'Mở rộng thêm dữ liệu 6 tháng'
    }
  },
  aiLogs: { w1: 'Hỏi AI gợi ý 3 câu hỏi thống kê' },
  autoEval: { items: [{ id: 't1_data', label: 'Chốt dữ liệu', done: true }] },
  custom: {}
}];
gvDom.window.__gvDebug.renderStudents();
const gvDoc = gvDom.window.document;
const briefTxt = gvDoc.querySelector('[data-gv-brief]').textContent;
assert.ok(briefTxt.includes('Kênh lịch sử chưa biết yếu tố ảnh hưởng lượt xem'), 'Thẻ GV hiển thị luôn Problem Statement');
assert.ok(briefTxt.includes('Độ dài video ảnh hưởng lượt xem'), 'Thẻ GV hiển thị luôn Câu hỏi thống kê');
assert.ok(briefTxt.includes('Kaggle YT History (350 dòng)') && briefTxt.includes('0.79'), 'Thẻ GV hiển thị dataset chốt và R2');
const fullTxt = gvDoc.querySelector('[data-gv-fullwork] .gv-work-details').textContent;
assert.ok(fullTxt.includes('YouTube History Channel') && fullTxt.includes('Đang chọn') && fullTxt.includes('Tách utils.py và app.py') && fullTxt.includes('Mở rộng thêm dữ liệu 6 tháng'), 'Khung mở rộng hiển thị đủ nội dung Bài 10, Bài 12 và Bài 13');
assert.ok(fullTxt.includes('Đã ghi 3/5 buổi'), 'Khung mở rộng đếm đúng 3/5 buổi đã ghi nội dung');

console.log('✅ All CSA_SPCK tests passed (Code.gs + Security + Pure + jsdom index.html + gv.html)!');
