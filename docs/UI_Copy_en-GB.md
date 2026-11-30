# Metronome — 英式英文界面文案

版本：1.0 · 日期：2026-11-30 · 语言：`en-GB`

本文是 [产品设计文档](PRD.md) 的文案附录。解释使用中文；表格中的界面文案可直接用于产品。花括号表示经过验证的动态值，不应原样显示。

## 1. 语言规则

- 使用英式拼写：Colour、Customise、Centre、Synchronise；本期不需要的单词无需为了体现英式风格而添加。
- 练习作名词用 Practice，作动词用 Practise。
- 音符采用 Minim、Crotchet、Quaver、Semiquaver；小节采用 Bar，避免同一界面混用 Measure。
- 控件使用 sentence case，例如 Time signature、Keep screen awake。
- 开始／停止固定为 Start / Stop，不混用 Play / Pause。停止会归零，不能误称 Pause。
- 产品名固定为 Metronome；Polyrhythm 为模式名；不出现 Pro、Premium、Upgrade。
- 错误先说明问题，再给可执行操作。界面不暴露 AudioContext、scheduler、localStorage 等实现术语。
- 所有可见文案、可访问名称、空状态和帮助均为英文；HTML 设置 `lang="en-GB"`。
- 时间和数字使用 en-GB 格式；例如 `1.5 s`、`120 BPM`、`30 November 2026`。动态脉冲数量处理单复数 pulse / pulses。

## 2. 主界面与播放

| Key | 英文文案 | 使用说明 |
|---|---|---|
| app.name | Metronome | 页面及产品标题 |
| app.description | A free metronome for focused practice, with subdivisions and polyrhythms. | 页面描述，不占主界面大面积 |
| mode.label | Mode | 模式选择 |
| mode.metronome | Metronome | 普通模式 |
| mode.polyrhythm | Polyrhythm | 复节奏模式 |
| transport.start | Start | 停止状态主按钮 |
| transport.stop | Stop | 播放中主按钮 |
| transport.starting | Starting… | 音频启动中 |
| transport.cancel | Cancel start | Starting 状态取消操作 |
| status.stopped | Stopped | 停止状态 |
| status.playing | Playing | 启动成功后显示 |
| status.interrupted | Playback interrupted | 中断状态 |
| transport.restart | Restart now | 立即应用所有目标值并归零 |
| transport.retry | Try again | 音频失败后重试 |
| pending.label | Pending | 目标配置未生效 |
| pending.beat | Applies next beat | 普通模式速度变更 |
| pending.pulse | Applies at the next Track A pulse | 复节奏速度变更 |
| pending.bar | Applies next bar | 普通结构设置变更 |
| pending.cycle | Applies next cycle | 复节奏结构设置变更 |
| pending.sound | Applies to the next sound | 音色变更 |
| pending.applied | Settings applied. | 可访问状态反馈，不逐拍播报 |
| mode.changeHelp | Changing mode stops playback. Select Start to begin again. | 模式选择帮助 |

## 3. 速度与拍号

| Key | 英文文案 | 使用说明 |
|---|---|---|
| tempo.label | Tempo | 速度控制标签 |
| tempo.unit | BPM | 显示单位 |
| tempo.input | Tempo in beats per minute | 数字输入可访问名称 |
| tempo.decrease | Decrease tempo | 减少按钮可访问名称 |
| tempo.increase | Increase tempo | 增加按钮可访问名称 |
| tempo.range | 20–300 BPM | 范围说明 |
| tempo.error | Enter a whole number from 20 to 300. | 非整数或越界 |
| tempo.current | Currently {bpm} BPM | 存在待生效速度时可选辅助文案 |
| tempo.minim | Minim = {bpm} BPM | 二分音符拍 |
| tempo.crotchet | Crotchet = {bpm} BPM | 四分音符拍 |
| tempo.quaver | Quaver = {bpm} BPM | 八分音符拍 |
| tempo.semiquaver | Semiquaver = {bpm} BPM | 十六分音符拍 |
| tempo.trackA | Track A pulse = {bpm} BPM | 复节奏速度说明 |
| signature.label | Time signature | 拍号 |
| signature.numerator | Beats per bar | 分子输入名称 |
| signature.denominator | Beat unit | 分母选择名称 |
| signature.custom | Custom | 自定义拍号 |
| signature.numeratorError | Enter a whole number from 1 to 16. | 分子错误 |
| signature.denominatorError | Choose 2, 4, 8 or 16 as the beat unit. | 恢复或输入异常 |
| signature.resetHelp | Changing the time signature resets the beat levels. | 切换拍号提示 |
| signature.eighthNoteHelp | BPM counts quaver beats in this time signature. | 分母为 8 的单位说明 |

## 4. 力度、细分和音色

| Key | 英文文案 | 使用说明 |
|---|---|---|
| beats.levels | Beat levels | 普通模式力度组 |
| level.accent | Accent | 重音 |
| level.normal | Normal | 常规力度 |
| level.soft | Soft | 轻音 |
| level.mute | Mute | 静音拍 |
| beats.changeHelp | Select a beat to cycle through Accent, Normal, Soft and Mute. | 力度操作提示 |
| beats.accessible | Beat {number}: {level}. Activate to change level. | 拍按钮可访问名称 |
| beats.allMuted | All beats are muted. | 所有拍静音 |
| subdivision.label | Subdivision | 细分选择 |
| subdivision.none | None | 无细分 |
| subdivision.two | Two per beat | 二等分 |
| subdivision.triplets | Triplets | 三连音 |
| subdivision.four | Four per beat | 四等分 |
| subdivision.dottedLongShort | Dotted long–short | 长短 3:1 |
| subdivision.dottedShortLong | Dotted short–long | Dotted short–long，短长 1:3 |
| subdivision.noneHelp | One pulse per beat. | 无细分解释 |
| subdivision.twoHelp | Two evenly spaced pulses per beat. | 二等分解释 |
| subdivision.tripletsHelp | Three evenly spaced pulses per beat. | 三连音解释 |
| subdivision.fourHelp | Four evenly spaced pulses per beat. | 四等分解释 |
| subdivision.dottedLongShortHelp | A long–short pattern with a 3:1 duration ratio. | 附点解释 |
| subdivision.dottedShortLongHelp | A short–long pattern with a 1:3 duration ratio. | 反向附点解释 |
| sound.label | Sound | 音色选择 |
| sound.click | Click | 音色 |
| sound.woodblock | Woodblock | 音色 |
| sound.cowbell | Cowbell | 音色 |
| sound.hihat | Hi-hat | 音色 |
| sound.preview | Preview sound | 停止时的一次试听 |
| sound.previewMuted | Unmute and raise the volume to preview this sound. | 预览输出为零时提示 |
| volume.master | Master volume | 主音量 |
| volume.mute | Mute sound | 主静音按钮 |
| volume.unmute | Unmute sound | 取消主静音 |
| volume.muted | Sound is muted. | 主静音状态 |
| volume.zero | Volume is set to zero. | 主音量 0 |

## 5. 复节奏

| Key | 英文文案 | 使用说明 |
|---|---|---|
| poly.ratio | Ratio | A:B 控制组 |
| poly.trackA | Track A | A 轨名称 |
| poly.trackB | Track B | B 轨名称 |
| poly.pulses | Pulses per cycle | 每轨数量 |
| poly.pulseError | Enter a whole number from 1 to 12. | 比例输入错误 |
| poly.description | Track A plays {a} pulses while Track B plays {b}. | a 大于 1 的主解释 |
| poly.descriptionOneA | Track A plays 1 pulse while Track B plays {b}. | A=1 的单数变体 |
| poly.equal | Both tracks play together. | A=B |
| poly.cycle | Shared cycle | 共同循环标签 |
| poly.cycleDuration | {seconds} s per cycle | 循环时长，最多两位小数；只用于显示 |
| poly.trackVolume | Track {track} volume | 各轨音量可访问名称 |
| poly.trackMute | Mute Track {track} | 静音轨道 |
| poly.trackUnmute | Unmute Track {track} | 恢复轨道 |
| poly.trackSound | Track {track} sound | 各轨音色 |
| poly.trackLevels | Track {track} pulse levels | 各轨力度组 |
| poly.pulseAccessible | Track {track}, pulse {number}: {level}. Activate to change level. | 单脉冲按钮 |
| poly.muted | Track {track} is muted. | 轨道静音反馈 |
| poly.allMuted | Both tracks are muted. | 两轨均无有效输出 |
| poly.resetHelp | Changing the ratio resets both tracks' pulse levels. | 比例变更提示 |
| poly.tempoHelp | BPM sets the speed of Track A. Both tracks share the same cycle. | 固定速度参照解释 |
| poly.noSubdivision | Subdivisions are available in Metronome mode. | 帮助面板说明，无需展示禁用的付费风格控件 |

## 6. 视觉与设置

| Key | 英文文案 | 使用说明 |
|---|---|---|
| visual.label | Visual mode | 视觉模式组 |
| visual.colour | Colour | 彩色提示 |
| visual.pendulum | Pendulum | 钟摆 |
| visual.pendulumTrack | Pendulum follows Track A. | 复节奏钟摆说明 |
| visual.reducedHelp | Motion is reduced. Beat indicators remain visible. | 减少动态效果反馈 |
| settings.open | Settings | 打开设置 |
| settings.close | Close settings | 关闭设置可访问名称 |
| theme.label | Theme | 主题 |
| theme.system | System | 跟随系统 |
| theme.light | Light | 浅色 |
| theme.dark | Dark | 深色 |
| motion.label | Reduced motion | 动效偏好 |
| motion.system | System | 跟随系统 |
| option.on | On | 开启 |
| option.off | Off | 关闭 |
| shortcuts.label | Keyboard shortcuts | 可关闭自定义快捷键 |
| wake.label | Keep screen awake | 亮屏开关 |
| wake.help | Keep the screen awake during playback, where supported. | 功能范围 |
| wake.unsupported | Keeping the screen awake is not supported in this browser. | 不支持 |
| wake.failed | This browser couldn't keep the screen awake. | 请求失败 |
| wake.released | Screen wake lock ended. Your screen may dim. | 系统撤销；必要时显示一次 |
| reset.open | Reset settings | 重置入口 |
| reset.title | Reset all settings? | 确认标题 |
| reset.body | This will stop playback and restore the default settings on this device. | 影响说明 |
| reset.confirm | Reset settings | 确认按钮 |
| common.cancel | Cancel | 取消 |
| reset.done | Default settings restored. | 成功反馈 |

## 7. 错误、恢复和本地保存

| Key | 英文文案 | 使用说明 |
|---|---|---|
| error.unsupported | Audio playback is not supported in this browser. | 无 Web Audio |
| error.start | Couldn't start audio. Select Try again. | 启动失败 |
| error.audio | Audio was interrupted. Select Start to begin again. | 音频中断 |
| error.hidden | Playback stopped while this page was hidden. | 页面隐藏 |
| error.timing | Timing was interrupted. Select Start to begin again. | 严重迟到或系统挂起 |
| error.storage | Your settings couldn't be saved on this device. | 保存失败，提示一次 |
| error.restore | Saved settings couldn't be restored. Default settings are in use. | 恢复失败 |
| storage.explanation | Your settings are saved in this browser. They are not synced across devices. | 保存范围 |
| playback.foreground | Keep this page visible while practising. Playback stops when the page is hidden. | 帮助中的前台要求 |
| playback.noSound | Check the app volume, your device volume and your audio output. | 无声排查 |
| common.dismiss | Dismiss | 关闭非阻挡提示 |

## 8. 帮助内容

### What does BPM mean?

> BPM means beats per minute. In Metronome mode, the beat unit follows the bottom number of the time signature. For example, 4/4 uses crotchets and 6/8 uses quavers. In Polyrhythm mode, BPM always follows Track A.

### What are subdivisions?

> Subdivisions add pulses within each beat. Triplets divide a beat into three equal parts. Dotted patterns divide the beat into long and short parts. The main tempo stays the same.

### How does 3:2 work?

> Track A plays three evenly spaced pulses in the same time that Track B plays two. Both tracks start each shared cycle together. At 120 BPM, Track A has a pulse every half-second, and the shared cycle lasts 1.5 seconds.

### How does the pendulum work?

> The pendulum reaches one side on each beat. A full swing from one side to the other and back takes two beats. In Polyrhythm mode, it follows Track A.

### Can I use it in the background?

> Keep the page visible during practice. Playback stops when you leave the page. If available, Keep screen awake can help prevent the screen from dimming while you practise.

### Can I use it offline?

> Once this page has fully loaded, its practice controls do not need an internet connection. Opening or reloading the app offline is not guaranteed.

### Is everything free?

> Yes. All features in Metronome are free to use. No account or subscription is required.

### About Metronome

> Metronome is a browser-based practice tool with adjustable beats, subdivisions and two-track polyrhythms. Your settings stay in this browser.

其余短标签：`Help`、`Close help`、`About`、`Version {version}`、`Keyboard shortcuts`。

## 9. 内容验收

- 每个字符串有稳定 key，避免组件内散落多份近似文案。
- 动态数字均来自合法配置；视觉循环时长可四舍五入，音频计算不能使用显示舍入值。
- 1 pulse / 多个 pulses 的处理需验证，不输出 `1 pulses`。
- 不出现中文、Color、Customize、未经验证的“零延迟”或“后台永不中断”宣传。
- 没有升级、试用、购买或付费锁图标。
- 可访问名称、错误、设置、帮助与 PRD 的行为一致。

## V1.1 移动界面增补

| 位置 | 英式英文文案 |
|---|---|
| 调速说明 | Turn to adjust · tap the number to type |
| 速度精确输入 | Tempo in beats per minute |
| 调速按钮 | Decrease tempo / Increase tempo |
| 点击测速 | Tap tempo / Tap four times |
| 配置侧栏 | Rhythm / Sound / Display |
| 手机配置入口 | Edit time signature / Choose subdivision / Open sound controls |
| 音色试听 | Preview sound |
| 复节奏音色轨 | Track A / Track B |
| 休止三连音 | Triplets · rest 1 / Triplets · rest 2 / Triplets · rest 3 |
| 反拍 | Offbeat |
| 面板确认 | Done |
| 面板内停止 | Stop |

声音名称：Click、Woodblock、Cowbell、Hi-hat、Rimshot、Claves、Snare、Low tom、Shaker、Beep。所有新增交互沿用 Colour、Crotchet、Quaver、Semiquaver 等英式英文。
