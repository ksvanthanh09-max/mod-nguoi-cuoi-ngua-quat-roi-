# whip-crack

Mod cho Claude Code: mỗi khi bạn gửi tin nhắn, một người pixel đứng ở đầu phải ô nhập vung roi quất qua khung chat, trúng Claude đứng ở đầu trái ô nhập. Roi để lại một chùm vệt trắng mờ dần, Claude nảy lên, và người quất roi hiện bóng thoại "Làm nhanh lên!" trên đầu.

A Claude Code mod: each time you send a message, a pixel man at the right end of the message box cracks a whip across the chat at Claude, who stands at the left end.

Chạy trên ứng dụng desktop (tab Code) và terminal ở chế độ toàn màn hình. Lệnh `/roi` dùng để ẩn hoặc hiện cảnh.

## Cài đặt

Gõ ở ô nhập của một phiên Claude Code trong terminal:

```
/plugin install whip-crack --marketplace ksvanthanh09-max/mod-nguoi-cuoi-ngua-quat-roi-
```

Trả lời `y` để thêm marketplace, rồi nhấn Enter để chọn phạm vi user.

Hoặc từ shell:

```
claude plugin install whip-crack --marketplace ksvanthanh09-max/mod-nguoi-cuoi-ngua-quat-roi-
```

Trong ứng dụng desktop, nơi `/plugin` không chạy: bấm + cạnh ô nhập, chọn Plugins, Add marketplace với `ksvanthanh09-max/mod-nguoi-cuoi-ngua-quat-roi-`, rồi Add plugin.

Repo này là riêng tư: chỉ người được mời trên GitHub mới cài được, và máy của họ phải có sẵn thông tin đăng nhập git cho github.com (khóa SSH, hoặc `gh auth login` rồi `gh auth setup-git`).

## Tùy chỉnh

- Chữ trong bóng thoại: `SPEECH` trong `hooks/art.ts`.
- Độ cao roi vươn tới: `REACH` trong `hooks/art.ts` (0.6 = 60% chiều cao cảnh).
- Nhịp quất: `T_RAISE`, `T_HIT`, `T_RECOIL`, `T_END`, `T_SAY` trong `hooks/art.ts`.
