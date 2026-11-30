import test from 'node:test';
import assert from 'node:assert/strict';

process.env.CLASSROOM_NO_LISTEN = '1';
const { toPosixRel, isPortableEnv, injectLessonHtml } = await import('../main/server.mjs');

test('Windows 反斜杠路径也会正常注入随堂黑板与退出按钮', () => {
  const sample = '<html><body><div id="root"></div></body></html>';

  const winLesson = injectLessonHtml('lessons\\demo_wave\\index.html', sample, { disableScratchboard: false });
  assert.match(winLesson, /\/player\/scratchboard\.js/);
  assert.match(winLesson, /\/player\/desktop_controls\.js/);

  const macLesson = injectLessonHtml('lessons/phys_g2jc_lec7/index.html', sample, { disableScratchboard: false });
  assert.match(macLesson, /\/player\/scratchboard\.js/);
  assert.match(macLesson, /\/player\/desktop_controls\.js/);

  const winHome = injectLessonHtml('player\\index.html', sample, { disableScratchboard: false });
  assert.doesNotMatch(winHome, /\/player\/scratchboard\.js/);
  assert.match(winHome, /\/player\/desktop_controls\.js/);

  assert.equal(toPosixRel('\\lessons\\demo_wave\\index.html'), 'lessons/demo_wave/index.html');
});

test('Windows 便携版环境变量存在时屏蔽随堂黑板但保留退出按钮', () => {
  const sample = '<html><body><div id="root"></div></body></html>';

  assert.equal(isPortableEnv({}), false);
  assert.equal(isPortableEnv({ PORTABLE_EXECUTABLE_DIR: 'D:\\Portable' }), true);
  assert.equal(isPortableEnv({ PORTABLE_EXECUTABLE_FILE: 'D:\\Portable\\teach-studio.exe' }), true);

  const portableLesson = injectLessonHtml('lessons\\phys_g2jc_lec13\\index.html', sample, { disableScratchboard: true });
  assert.doesNotMatch(portableLesson, /\/player\/scratchboard\.js/);
  assert.match(portableLesson, /\/player\/desktop_controls\.js/);
});
