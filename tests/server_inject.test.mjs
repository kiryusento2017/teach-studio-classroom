import test from 'node:test';
import assert from 'node:assert/strict';

process.env.CLASSROOM_NO_LISTEN = '1';
const { toPosixRel, injectLessonHtml } = await import('../main/server.mjs');

test('Windows 反斜杠路径与便携版环境均正常注入退出按钮且屏蔽随堂黑板入口', () => {
  const sample = '<html><body><div id="root"></div></body></html>';
  const prevDir = process.env.PORTABLE_EXECUTABLE_DIR;
  const prevFile = process.env.PORTABLE_EXECUTABLE_FILE;
  try {
    process.env.PORTABLE_EXECUTABLE_DIR = 'D:\\Portable';
    process.env.PORTABLE_EXECUTABLE_FILE = 'D:\\Portable\\teach-studio.exe';

    const winLesson = injectLessonHtml('lessons\\demo_wave\\index.html', sample);
    assert.doesNotMatch(winLesson, /\/player\/scratchboard\.js/);
    assert.match(winLesson, /\/player\/desktop_controls\.js/);

    const macLesson = injectLessonHtml('lessons/phys_g2jc_lec7/index.html', sample);
    assert.doesNotMatch(macLesson, /\/player\/scratchboard\.js/);
    assert.match(macLesson, /\/player\/desktop_controls\.js/);

    const winHome = injectLessonHtml('player\\index.html', sample);
    assert.doesNotMatch(winHome, /\/player\/scratchboard\.js/);
    assert.match(winHome, /\/player\/desktop_controls\.js/);

    assert.equal(toPosixRel('\\lessons\\demo_wave\\index.html'), 'lessons/demo_wave/index.html');
  } finally {
    if (prevDir === undefined) delete process.env.PORTABLE_EXECUTABLE_DIR;
    else process.env.PORTABLE_EXECUTABLE_DIR = prevDir;
    if (prevFile === undefined) delete process.env.PORTABLE_EXECUTABLE_FILE;
    else process.env.PORTABLE_EXECUTABLE_FILE = prevFile;
  }
});
