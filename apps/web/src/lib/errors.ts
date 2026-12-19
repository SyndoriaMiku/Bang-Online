const AUTH_MESSAGES: Record<string, string> = {
  INVALID_INPUT: 'Thông tin không hợp lệ. Kiểm tra username và mật khẩu rồi thử lại.',
  INVITE_INVALID: 'Mã mời không hợp lệ hoặc đã bị tắt.',
  INVITE_EXHAUSTED: 'Mã mời đã hết lượt sử dụng.',
  INVITE_EXPIRED: 'Mã mời đã hết hạn.',
  USERNAME_TAKEN: 'Tên đăng nhập đã tồn tại.',
  INVALID_CREDENTIALS: 'Sai tên đăng nhập hoặc mật khẩu.',
  UNAUTHORIZED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  INTERNAL: 'Có lỗi xảy ra. Vui lòng thử lại.',
};

const ROOM_MESSAGES: Record<string, string> = {
  ALREADY_IN_ROOM: 'Bạn đang ở trong một phòng khác.',
  ROOM_NOT_FOUND: 'Không tìm thấy phòng với mã này.',
  ROOM_FULL: 'Phòng đã đầy.',
  ROOM_STARTED: 'Phòng đã bắt đầu chơi.',
  ROOM_PLAYING: 'Không thể thực hiện khi trận đang diễn ra.',
  NOT_HOST: 'Chỉ chủ phòng mới làm được việc này.',
  NOT_READY: 'Có người chưa sẵn sàng.',
  INVALID_PLAYER_COUNT: 'Số người chơi chưa phù hợp với chế độ này.',
  PLAYER_NOT_FOUND: 'Không tìm thấy người chơi.',
  CANNOT_KICK_SELF: 'Không thể tự kick chính mình.',
  INVALID_MODE: 'Chế độ chơi không hợp lệ.',
  GAME_NOT_ACTIVE: 'Trận chưa bắt đầu.',
  ROOM_NOT_FINISHED: 'Trận chưa kết thúc.',
  DISCONNECTED: 'Mất kết nối tới máy chủ. Đang thử kết nối lại…',
  INTERNAL: 'Có lỗi xảy ra. Vui lòng thử lại.',
};

const GAME_MESSAGES: Record<string, string> = {
  INVALID_ACTION: 'Thao tác không hợp lệ.',
  NOT_YOUR_TURN: 'Chưa đến lượt của bạn.',
  NOT_YOUR_PENDING: 'Hành động này đang chờ người chơi khác.',
  INVALID_TARGET: 'Mục tiêu không hợp lệ.',
  OUT_OF_RANGE: 'Mục tiêu nằm ngoài tầm bắn.',
  CARD_NOT_IN_HAND: 'Lá bài này không còn trên tay bạn.',
  INVALID_DRAFT_PICK: 'Lựa chọn nhân vật không hợp lệ.',
  DRAFT_ALREADY_CHOSEN: 'Bạn đã chọn nhân vật rồi.',
  GAME_NOT_IN_DRAFT: 'Giai đoạn chọn nhân vật đã kết thúc.',
  INSUFFICIENT_CHARACTERS: 'Chưa đủ nhân vật cho số người chơi; hãy giảm số người hoặc bỏ bớt chế độ/pack.',
  INVALID_MODE: 'Chế độ chơi không hợp lệ.',
  INVALID_PLAYER_COUNT: 'Số người chơi không phù hợp với chế độ này.',
  DUPLICATE_CARD_IN_PLAY: 'Bạn đã có lá cùng loại đang ở trên bàn.',
  BANG_LIMIT: 'Bạn đã dùng Bang! trong lượt này.',
  CARD_UNPLAYABLE: 'Hiện không thể dùng lá bài này.',
  GAME_OVER: 'Ván chơi đã kết thúc.',
  INVALID_CARD_ID: 'Không tìm thấy lá bài được chọn.',
  NO_BARREL: 'Không có Barrel sẵn sàng để dùng.',
  ALREADY_USED_BARREL: 'Barrel này đã được dùng để né phát bắn này.',
  CANNOT_SID_HEAL: 'Sid Ketchum cần đúng 2 lá và còn thiếu máu để hồi.',
  INVALID_CARDS: 'Số lá bài được chọn không hợp lệ.',
  PENDING_MISMATCH: 'Trạng thái phản hồi đã thay đổi. Hãy kiểm tra lại bàn chơi.',
};

const ADMIN_MESSAGES: Record<string, string> = {
  FORBIDDEN: 'Tài khoản của bạn không có quyền quản trị.',
  NOT_FOUND: 'Không tìm thấy mã mời.',
};

export function authErrorMessage(code: string): string {
  return AUTH_MESSAGES[code] ?? 'Đăng nhập/đăng ký chưa thành công. Vui lòng thử lại.';
}

export function roomErrorMessage(code: string): string {
  return ROOM_MESSAGES[code] ?? GAME_MESSAGES[code] ?? ADMIN_MESSAGES[code] ?? 'Thao tác chưa thành công. Vui lòng thử lại.';
}

export function gameErrorMessage(code: string): string {
  return GAME_MESSAGES[code] ?? ROOM_MESSAGES[code] ?? 'Thao tác trong ván chưa thành công. Vui lòng thử lại.';
}
