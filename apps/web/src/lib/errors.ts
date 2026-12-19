const AUTH_MESSAGES: Record<string, string> = {
  INVALID_INPUT:
    'Thông tin không hợp lệ: username 3–24 ký tự (chữ, số, _), mật khẩu từ 8 ký tự.',
  INVITE_INVALID: 'Mã mời không hợp lệ hoặc đã bị tắt.',
  INVITE_EXHAUSTED: 'Mã mời đã hết lượt sử dụng.',
  INVITE_EXPIRED: 'Mã mời đã hết hạn.',
  USERNAME_TAKEN: 'Tên đăng nhập đã tồn tại.',
  INVALID_CREDENTIALS: 'Sai tên đăng nhập hoặc mật khẩu.',
  INTERNAL: 'Có lỗi xảy ra, thử lại nhé.',
};

const ROOM_MESSAGES: Record<string, string> = {
  ALREADY_IN_ROOM: 'Bạn đang ở trong một phòng khác.',
  ROOM_NOT_FOUND: 'Không tìm thấy phòng với mã này.',
  ROOM_FULL: 'Phòng đã đầy.',
  ROOM_STARTED: 'Phòng đã bắt đầu chơi.',
  ROOM_PLAYING: 'Không thể thực hiện khi trận đang diễn ra.',
  NOT_HOST: 'Chỉ chủ phòng mới làm được việc này.',
  NOT_READY: 'Có người chưa sẵn sàng.',
  INVALID_PLAYER_COUNT: 'Số người chơi chưa hợp lệ cho mode này.',
  PLAYER_NOT_FOUND: 'Không tìm thấy người chơi.',
  CANNOT_KICK_SELF: 'Không thể tự kick chính mình.',
  INVALID_MODE: 'Mode chơi không hợp lệ.',
  DISCONNECTED: 'Mất kết nối tới server, thử lại nhé.',
  INTERNAL: 'Có lỗi xảy ra, thử lại nhé.',
};

export function authErrorMessage(code: string): string {
  return AUTH_MESSAGES[code] ?? AUTH_MESSAGES.INTERNAL!;
}

export function roomErrorMessage(code: string): string {
  return ROOM_MESSAGES[code] ?? ROOM_MESSAGES.INTERNAL!;
}
