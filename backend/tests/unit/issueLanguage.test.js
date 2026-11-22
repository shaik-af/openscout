import test from 'node:test';
import assert from 'node:assert/strict';
import { isEnglishIssue } from '../../src/services/issueService.js';

test('Rejects predominantly Chinese issue title', () => {
    assert.equal(
        isEnglishIssue({
            title: '6级水的透镜仓放不进去透镜',
            body: 'This issue describes a problem with the game interface and provides detailed steps to reproduce the issue.'
        }),
        false
    );
});

test('Accepts English issue', () => {
    assert.equal(
        isEnglishIssue({
            title: 'Fix incorrect rendering in settings panel',
            body: 'The settings panel renders incorrectly when users resize the application window.'
        }),
        true
    );
});

test('Allows incidental Chinese text in English issue', () => {
    assert.equal(
        isEnglishIssue({
            title: 'Improve internationalization support',
            body: 'The application should display translated text such as 中文 correctly when switching languages.'
        }),
        true
    );
});

test('Rejects predominantly Chinese description', () => {
    assert.equal(
        isEnglishIssue({
            title: 'Interface bug',
            body: '这个界面在打开设置页面的时候无法正常显示，需要修复布局和按钮的问题。'
        }),
        false
    );
});
