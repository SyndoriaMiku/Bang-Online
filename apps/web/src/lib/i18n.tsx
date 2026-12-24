import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Language = 'vi' | 'en';
export const LANGUAGE_STORAGE_KEY = 'bang-online-language';

const vi = {
  'app.opening': 'Đang mở trang…', 'app.loading': 'Đang tải…',
  'auth.brand': 'Bàn bài của anh em', 'auth.loginTitle': 'Mời bạn nhập cuộc. Tên và mật khẩu sẽ giữ chỗ cho ván sau.',
  'auth.registerEyebrow': 'Lời mời riêng', 'auth.registerTitle': 'Nhập mã mời của chủ bàn để lập tài khoản.',
  'auth.username': 'Tên đăng nhập', 'auth.password': 'Mật khẩu', 'auth.inviteCode': 'Mã mời',
  'auth.invitePlaceholder': 'VD: ABCD2345', 'auth.login': 'Lên bàn chơi', 'auth.loggingIn': 'Đang vào…',
  'auth.register': 'Nhận lời mời', 'auth.registering': 'Đang tạo…', 'auth.noAccount': 'Chưa có tài khoản?',
  'auth.registerLink': 'Đăng ký bằng mã mời', 'auth.hasAccount': 'Đã có tài khoản?', 'auth.loginLink': 'Đăng nhập',
  'nav.backLobby': 'Bang! Online — về sảnh', 'nav.main': 'Điều hướng chính', 'nav.lobby': 'Sảnh chơi',
  'nav.admin': 'Quản trị', 'nav.connected': 'Đang kết nối', 'nav.reconnecting': 'Đang nối lại',
  'nav.logout': 'Thoát', 'nav.footer': 'Chơi cùng bạn bè',
  'lobby.title': 'Sảnh chơi', 'lobby.description': 'Chọn luật, mở bàn hoặc nhập mã để theo chân bạn bè.',
  'lobby.online': 'Đường dây thông suốt', 'lobby.seated': 'BẠN ĐANG CÓ GHẾ', 'lobby.resume': 'Trở lại phòng {code}',
  'lobby.createTitle': 'Mở một bàn', 'lobby.createHint': 'Chủ bàn chọn luật chơi.', 'lobby.mode': 'Luật chơi',
  'lobby.basicAvailable': 'Bộ Basic hiện đủ nhân vật cho {min}–{max} người.', 'lobby.creating': 'Đang dựng bàn…',
  'lobby.create': 'Dựng bàn chơi', 'lobby.joinTitle': 'Vào bàn bạn bè', 'lobby.joinHint': 'Nhập mã phòng chủ bàn gửi bạn.',
  'lobby.roomCode': 'Mã phòng', 'lobby.join': 'Nhập cuộc', 'lobby.rooms': 'Bàn đang mở',
  'lobby.roomsHint': 'Các cuộc chơi đang chờ thêm tay súng.', 'lobby.roomCount': '{count} bàn', 'lobby.roomCountOne': '1 bàn',
  'lobby.updating': 'Đang cập nhật', 'lobby.listening': 'Đang nghe ngóng các bàn chơi…',
  'lobby.disconnected': 'Mất kết nối. Đang thử nối lại sảnh…', 'lobby.empty': 'Chưa có bàn nào. Hãy mở bàn đầu tiên.',
  'lobby.host': 'Chủ bàn', 'lobby.people': '{count}/{max} người', 'lobby.optionPlayers': '{min}–{max} người', 'lobby.fullBasic': 'Đã đủ tối đa {max} người với bộ Basic',
  'lobby.enter': 'Vào bàn', 'lobby.full': 'Đủ người', 'lobby.expansions': 'Các bộ đang chuẩn bị',
  'lobby.expansionNote': 'Basic và Dodge City đã sẵn sàng · các bộ khác chưa sẵn sàng', 'lobby.notReady': 'Chưa sẵn sàng',
  'lobby.ready': 'Sẵn sàng', 'lobby.addDodge': 'Thêm Dodge City (40 lá bài)',
  'lobby.expansion.dodge': '15 nhân vật · bài viền xanh', 'lobby.expansion.valley': '8 nhân vật · luật đang chuẩn bị',
  'lobby.expansion.wws': '8 nhân vật · event để sau', 'lobby.expansion.noon': 'Bộ sự kiện riêng',
  'room.emptyEyebrow': 'Bàn trống', 'room.notSeated': 'Bạn chưa ngồi ở bàn nào.',
  'room.returnHint': 'Quay lại sảnh để tham gia bạn bè hoặc dựng một bàn mới.', 'room.backLobby': 'Về sảnh chơi',
  'room.syncing': 'Đang đồng bộ bàn chơi', 'room.syncHint': 'Đang khôi phục trạng thái mới nhất từ máy chủ…',
  'room.waiting': 'Phòng chờ · {mode}', 'room.readyTitle': 'Sẵn sàng lên đường?',
  'room.codeLabel': 'Mã phòng', 'room.shareHint': '— gửi cho bạn bè để họ nhập cuộc.', 'room.roster': 'Danh sách tay súng',
  'room.playersAtTable': '{count} người ở bàn', 'room.capacity': 'Bộ Basic · {min}–{max} người chơi cho chế độ này',
  'room.tableStatus': 'Trạng thái bàn', 'room.readyCount': '{ready}/{total} sẵn sàng',
  'room.capacityWarning': 'Bộ Basic hiện hỗ trợ {min}–{max} người cho mode này.', 'room.start': 'Bắt đầu ván',
  'room.unready': 'Bỏ sẵn sàng', 'room.ready': 'Sẵn sàng', 'room.leave': 'Rời bàn',
  'room.waitAll': 'Đợi mọi người sẵn sàng.', 'room.you': 'Bạn', 'room.host': 'Chủ bàn',
  'room.readyStatus': 'Sẵn sàng', 'room.waitingStatus': 'Đang đợi', 'room.kick': 'Mời rời bàn',
  'draft.secret': 'Chọn bí mật', 'draft.title': 'Chọn tay súng của bạn',
  'draft.description': 'Bạn chọn {count} nhân vật. Các đối thủ không thấy lựa chọn cho tới khi mọi người chốt.',
  'draft.chosen': 'đã chọn', 'draft.choice': 'LỰA CHỌN {number}', 'draft.selected': 'Đã chọn',
  'draft.locked': 'Đã khóa lựa chọn — đang chờ mọi người.', 'draft.selectedCount': 'Đã chọn {selected}/{total}',
  'draft.hp': 'Máu khởi đầu dự kiến', 'draft.sending': 'Đang gửi…', 'draft.lockedButton': 'Đã chốt',
  'draft.confirm': 'Chốt nhân vật',
  'game.leave': '← Rời bàn', 'game.room': 'Phòng {code}', 'game.turn': 'Lượt của {name}',
  'game.deck': 'Bộ bài', 'game.log': 'Nhật ký', 'game.online': 'Trực tuyến', 'game.reconnecting': 'Đang nối lại',
  'game.sending': 'Đang gửi…', 'game.draw': 'Rút bài · {count}', 'game.discard': 'Chồng bỏ · {count}',
  'game.pendingMe': 'Cần phản hồi của bạn', 'game.waiting': 'Đang chờ {name} phản hồi…',
  'game.noEvents': 'Chưa có diễn biến mới.', 'game.logTitle': 'Diễn biến', 'game.status': 'Trạng thái',
  'game.deckStatus': 'Bộ bài còn {deck} lá. Chồng bỏ {discard} lá.', 'game.character': 'Nhân vật: {names}',
  'game.rangeDistance': 'Khoảng cách {distance} · Tầm {range}', 'game.currentRange': 'Tầm Bang! {range}', 'game.rangeWithin': 'Trong tầm', 'game.rangeOutside': 'Ngoài tầm', 'game.hiddenOverflow': '+{count}',
  'game.targetConfirm': 'Xác nhận nước đi', 'game.noTarget': 'Không có mục tiêu hợp lệ cho lá bài này ở lượt hiện tại.',
  'game.pickTarget': 'Bấm vào một tay súng được đánh dấu trên bàn.', 'game.takeFrom': 'Lấy một lá từ',
  'game.discardFrom': 'Chọn lá để bỏ từ', 'game.chooseTableCard': 'Chọn lá trên bàn của {name}',
  'game.serverChooses': 'Máy chủ sẽ chọn lá theo luật của game.', 'game.cancel': 'Hủy chọn', 'game.playConfirm': 'Xác nhận đánh bài',
  'game.costCard': 'Chọn thêm 1 lá trên tay để bỏ cùng', 'game.pickTargetSource': 'Chọn nguồn bài của mục tiêu', 'game.tableCards': 'Bài trên bàn có thể dùng',
  'game.hand': 'Tay bài của bạn', 'game.sidPick': 'Chọn hai lá hồi máu · {count}/2',
  'game.yourTurn': 'Lượt của bạn — chọn một lá', 'game.waitResponse': 'Đang chờ bạn phản hồi',
  'game.notTurn': 'Chưa đến lượt', 'game.noCards': 'Không có lá bài trên tay', 'game.sidCancel': 'Hủy Sid Ketchum',
  'game.sidHeal': 'Sid Ketchum · hồi 1 máu', 'game.sidConfirm': 'Bỏ 2 lá · Xác nhận', 'game.endTurn': 'Kết thúc lượt',
  'game.out': 'ĐÃ GỤC', 'game.noGear': 'Không có trang bị', 'game.hiddenCard': 'Lá bài úp',
  'game.hiddenCards': '{count} lá bài úp', 'game.gunslinger': 'Một tay súng', 'game.otherPlayer': 'người chơi khác',
  'game.event.played': '{name} ra {card}', 'game.event.damage': '{name} mất {count} máu',
  'game.event.heal': '{name} hồi {count} máu', 'game.event.eliminated': '{name} bị loại',
  'game.event.turn': 'Lượt của {name}', 'game.event.finished': 'Ván đấu kết thúc',
  'game.event.dynamite': '{name} bị Thuốc nổ gây sát thương!', 'game.event.discard': '{name} bỏ một lá bài',
  'stage.damage': '{name} mất {count} máu', 'stage.heal': '{name} hồi {count} máu',
  'stage.dynamite': 'Thuốc nổ phát nổ!', 'stage.eliminated': '{name} đã bị loại',
  'stage.finished': 'Ván đấu kết thúc', 'stage.played': '{name} ra {card}', 'stage.card': 'Một lá bài được đánh',
  'pending.bang': 'Bạn đang bị nhắm bắn!', 'pending.duel': 'Một cuộc đấu súng',
  'pending.indians': 'Người da đỏ tấn công', 'pending.lethal': 'Bạn sắp gục — cứu nguy ngay!',
  'pending.discard': 'Bỏ bớt bài trên tay', 'pending.modifier': 'Chọn cách rút bài',
  'pending.kit': 'Kit Carlson xem 3 lá đầu', 'pending.jesse': 'Jesse Jones lấy bài đầu',
  'pending.pedro': 'Pedro Ramirez rút bài đầu', 'pending.store': 'Chọn một lá ở Cửa hàng',
  'pending.lucky': 'Lucky Duke chọn kết quả', 'pending.luckySuccess': 'Thành công', 'pending.luckyFail': 'Thất bại',
  'pending.brawl': 'Ẩu đả: chọn cách bỏ bài của mục tiêu',
  'pending.missed': 'Dùng Né!', 'pending.bangAsMissed': 'Dùng Bắn! để né', 'pending.barrel': 'Thử Barrel',
  'pending.pass': 'Chịu trận', 'pending.bangCard': 'Bắn!', 'pending.damage': 'Nhận 1 sát thương',
  'pending.brawlHand': 'Bỏ ngẫu nhiên 1 lá trên tay mục tiêu',
  'pending.beerSave': 'Uống Bia cứu mạng', 'pending.sidHint': 'Hoặc chọn 2 lá để Sid Ketchum hồi 1 máu ({count}/2)',
  'pending.sidUse': 'Dùng Sid Ketchum', 'pending.accept': 'Chấp nhận gục ngã',
  'pending.pickCount': 'Chọn đúng {count} lá ({selected}/{count})', 'pending.confirm': 'Xác nhận',
  'pending.deck': 'Rút từ bộ bài', 'pending.discardPile': 'Lấy từ chồng bỏ',
  'pending.discardCard': 'Bỏ {card}', 'pending.takeFromPlayer': 'Lấy bài của {name}',
  'pending.modifier.blackJack': 'Black Jack · rút thêm nếu đỏ', 'pending.modifier.jesse': 'Jesse Jones · lấy từ người khác',
  'pending.modifier.kit': 'Kit Carlson · xem 3 chọn 2', 'pending.modifier.pedro': 'Pedro Ramirez · lấy từ chồng bỏ',
  'game.table': 'Bài trên bàn', 'game.turnChip': 'ĐANG LƯỢT',
  'result.hp': '{hp} máu', 'admin.expiryLabel': 'Hết hạn',
  'result.finished': 'Ván đấu kết thúc', 'result.win': 'Bạn đã thắng!', 'result.lose': 'Ván này chưa dành cho bạn.',
  'result.sheriff': 'Cảnh sát trưởng và đồng đội giữ được miền Tây.',
  'result.outlaws': 'Băng tội phạm đã làm chủ cuộc chơi.', 'result.renegade': 'Kẻ phản bội là người cuối cùng còn đứng.',
  'result.ffa': 'Tay súng cuối cùng còn trụ lại đã thắng.', 'result.roles': 'Vai trò được lật mở',
  'result.noRole': 'Không vai trò', 'result.rematch': 'Chơi lại ván mới',
  'role.sheriff': 'Cảnh sát trưởng', 'role.deputy': 'Phó cảnh sát', 'role.outlaw': 'Tội phạm', 'role.renegade': 'Kẻ phản bội',
  'admin.title': 'Quản trị', 'admin.description': 'Quản lý mã mời và danh sách tài khoản.',
  'admin.createInvite': 'Tạo mã mời', 'admin.maxUses': 'Số lượt dùng', 'admin.expiresIn': 'Hết hạn sau (ngày)',
  'admin.neverExpiresPlaceholder': 'Trống = không hết hạn', 'admin.note': 'Ghi chú', 'admin.create': 'Tạo mã',
  'admin.invites': 'Mã mời ({count})', 'admin.loadingInvites': 'Đang tải mã mời…',
  'admin.noInvites': 'Chưa có mã mời nào.', 'admin.uses': '{used}/{max} lượt',
  'admin.disabled': 'Đã tắt', 'admin.enabled': 'Đang bật', 'admin.expiry': 'Hết hạn: {date}',
  'admin.neverExpires': 'Không hết hạn', 'admin.save': 'Lưu', 'admin.cancel': 'Hủy',
  'admin.edit': 'Sửa', 'admin.enable': 'Bật lại', 'admin.disable': 'Tắt',
  'admin.invalidInvite': 'Giá trị không hợp lệ: số lượt 1–100, số ngày ≥ 1 hoặc để trống.',
  'admin.accounts': 'Tài khoản ({count})', 'admin.loadingUsers': 'Đang tải danh sách tài khoản…',
  'admin.player': 'Người chơi',
  'language.label': 'Ngôn ngữ', 'language.vi': 'Tiếng Việt', 'language.en': 'English',
  'error.auth.INVALID_INPUT': 'Thông tin không hợp lệ. Kiểm tra username và mật khẩu rồi thử lại.',
  'error.auth.INVITE_INVALID': 'Mã mời không hợp lệ hoặc đã bị tắt.', 'error.auth.INVITE_EXHAUSTED': 'Mã mời đã hết lượt sử dụng.',
  'error.auth.INVITE_EXPIRED': 'Mã mời đã hết hạn.', 'error.auth.USERNAME_TAKEN': 'Tên đăng nhập đã tồn tại.',
  'error.auth.INVALID_CREDENTIALS': 'Sai tên đăng nhập hoặc mật khẩu.', 'error.auth.UNAUTHORIZED': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'error.INTERNAL': 'Có lỗi xảy ra. Vui lòng thử lại.', 'error.room.ALREADY_IN_ROOM': 'Bạn đang ở trong một phòng khác.',
  'error.room.ROOM_NOT_FOUND': 'Không tìm thấy phòng với mã này.', 'error.room.ROOM_FULL': 'Phòng đã đầy.',
  'error.room.ROOM_STARTED': 'Phòng đã bắt đầu chơi.', 'error.room.ROOM_PLAYING': 'Không thể thực hiện khi trận đang diễn ra.',
  'error.room.NOT_HOST': 'Chỉ chủ phòng mới làm được việc này.', 'error.room.NOT_READY': 'Có người chưa sẵn sàng.',
  'error.room.INVALID_PLAYER_COUNT': 'Số người chơi chưa phù hợp với chế độ này.', 'error.room.PLAYER_NOT_FOUND': 'Không tìm thấy người chơi.',
  'error.room.CANNOT_KICK_SELF': 'Không thể tự kick chính mình.', 'error.room.INVALID_MODE': 'Chế độ chơi không hợp lệ.',
  'error.room.INVALID_PACKS': 'Gói mở rộng được chọn không hợp lệ hoặc chưa sẵn sàng.',
  'error.room.GAME_NOT_ACTIVE': 'Trận chưa bắt đầu.', 'error.room.ROOM_NOT_FINISHED': 'Trận chưa kết thúc.',
  'error.room.DISCONNECTED': 'Mất kết nối tới máy chủ. Đang thử kết nối lại…',
  'error.game.INVALID_ACTION': 'Thao tác không hợp lệ.', 'error.game.NOT_YOUR_TURN': 'Chưa đến lượt của bạn.',
  'error.game.NOT_YOUR_PENDING': 'Hành động này đang chờ người chơi khác.', 'error.game.INVALID_TARGET': 'Mục tiêu không hợp lệ.',
  'error.game.OUT_OF_RANGE': 'Mục tiêu nằm ngoài tầm bắn.', 'error.game.CARD_NOT_IN_HAND': 'Lá bài này không còn trên tay bạn.',
  'error.game.INVALID_DRAFT_PICK': 'Lựa chọn nhân vật không hợp lệ.', 'error.game.DRAFT_ALREADY_CHOSEN': 'Bạn đã chọn nhân vật rồi.',
  'error.game.GAME_NOT_IN_DRAFT': 'Giai đoạn chọn nhân vật đã kết thúc.',
  'error.game.INSUFFICIENT_CHARACTERS': 'Chưa đủ nhân vật cho số người chơi; hãy giảm số người hoặc bỏ bớt chế độ/pack.',
  'error.game.DUPLICATE_CARD_IN_PLAY': 'Bạn đã có lá cùng loại đang ở trên bàn.', 'error.game.BANG_LIMIT': 'Bạn đã dùng Bang! trong lượt này.',
  'error.game.CARD_UNPLAYABLE': 'Hiện không thể dùng lá bài này.', 'error.game.GAME_OVER': 'Ván chơi đã kết thúc.',
  'error.game.INVALID_CARD_ID': 'Không tìm thấy lá bài được chọn.', 'error.game.NO_BARREL': 'Không có Barrel sẵn sàng để dùng.',
  'error.game.ALREADY_USED_BARREL': 'Barrel này đã được dùng để né phát bắn này.',
  'error.game.CANNOT_SID_HEAL': 'Sid Ketchum cần đúng 2 lá và còn thiếu máu để hồi.',
  'error.game.INVALID_CARDS': 'Số lá bài được chọn không hợp lệ.',
  'error.game.PENDING_MISMATCH': 'Trạng thái phản hồi đã thay đổi. Hãy kiểm tra lại bàn chơi.',
  'error.admin.FORBIDDEN': 'Tài khoản của bạn không có quyền quản trị.', 'error.admin.NOT_FOUND': 'Không tìm thấy mã mời.',
  'error.auth.fallback': 'Đăng nhập/đăng ký chưa thành công. Vui lòng thử lại.',
  'error.room.fallback': 'Thao tác chưa thành công. Vui lòng thử lại.', 'error.game.fallback': 'Thao tác trong ván chưa thành công. Vui lòng thử lại.',
  'error.lobby.codeRequired': 'Nhập mã phòng để tham gia.',
  'error.login.credentialsRequired': 'Nhập tên đăng nhập và mật khẩu.',
  'error.admin.invalidInvite': 'Giá trị không hợp lệ: số lượt 1–100, số ngày ≥ 1 hoặc để trống.',
} as const;

const en: Record<keyof typeof vi, string> = {
  'app.opening': 'Opening…', 'app.loading': 'Loading…',
  'auth.brand': 'A table for friends', 'auth.loginTitle': 'Pull up a chair. Your username and password will save your seat for next time.',
  'auth.registerEyebrow': 'Private invitation', 'auth.registerTitle': 'Enter the host’s invite code to create an account.',
  'auth.username': 'Username', 'auth.password': 'Password', 'auth.inviteCode': 'Invite code',
  'auth.invitePlaceholder': 'e.g. ABCD2345', 'auth.login': 'Enter the saloon', 'auth.loggingIn': 'Signing in…',
  'auth.register': 'Accept invitation', 'auth.registering': 'Creating account…', 'auth.noAccount': 'New to the table?',
  'auth.registerLink': 'Sign up with an invite', 'auth.hasAccount': 'Already have an account?', 'auth.loginLink': 'Sign in',
  'nav.backLobby': 'Bang! Online — back to lobby', 'nav.main': 'Main navigation', 'nav.lobby': 'Lobby',
  'nav.admin': 'Admin', 'nav.connected': 'Connected', 'nav.reconnecting': 'Reconnecting',
  'nav.logout': 'Sign out', 'nav.footer': 'Play with friends',
  'lobby.title': 'Lobby', 'lobby.description': 'Choose a ruleset, open a table, or enter your friends’ room code.',
  'lobby.online': 'Line is clear', 'lobby.seated': 'YOUR SEAT IS WAITING', 'lobby.resume': 'Return to room {code}',
  'lobby.createTitle': 'Open a table', 'lobby.createHint': 'The host chooses the rules.', 'lobby.mode': 'Ruleset',
  'lobby.basicAvailable': 'The Basic set supports {min}–{max} players here.', 'lobby.creating': 'Setting up table…',
  'lobby.create': 'Create table', 'lobby.joinTitle': 'Join your friends', 'lobby.joinHint': 'Enter the room code from the host.',
  'lobby.roomCode': 'Room code', 'lobby.join': 'Join table', 'lobby.rooms': 'Open tables',
  'lobby.roomsHint': 'Games waiting for more gunslingers.', 'lobby.roomCount': '{count} tables', 'lobby.roomCountOne': '1 table',
  'lobby.updating': 'Updating', 'lobby.listening': 'Looking for open tables…',
  'lobby.disconnected': 'Connection lost. Reconnecting to the lobby…', 'lobby.empty': 'No open tables. Start the first one.',
  'lobby.host': 'Host', 'lobby.people': '{count}/{max} players', 'lobby.optionPlayers': '{min}–{max} players', 'lobby.fullBasic': 'Basic set limit: {max} players',
  'lobby.enter': 'Join', 'lobby.full': 'Full', 'lobby.expansions': 'Upcoming packs',
  'lobby.expansionNote': 'Basic and Dodge City are ready · other packs are not ready', 'lobby.notReady': 'Not ready yet',
  'lobby.ready': 'Ready', 'lobby.addDodge': 'Add Dodge City (40 cards)',
  'lobby.expansion.dodge': '15 characters · green-border cards', 'lobby.expansion.valley': '8 characters · rules in preparation',
  'lobby.expansion.wws': '8 characters · events coming later', 'lobby.expansion.noon': 'Standalone event pack',
  'room.emptyEyebrow': 'Empty table', 'room.notSeated': 'You are not seated at a table.',
  'room.returnHint': 'Return to the lobby to join friends or set up a new table.', 'room.backLobby': 'Back to lobby',
  'room.syncing': 'Syncing table', 'room.syncHint': 'Restoring the latest state from the server…',
  'room.waiting': 'Waiting room · {mode}', 'room.readyTitle': 'Ready to ride?',
  'room.codeLabel': 'Room code', 'room.shareHint': '— share it with friends so they can join.', 'room.roster': 'Gunslingers at the table',
  'room.playersAtTable': '{count} players at the table', 'room.capacity': 'Basic set · {min}–{max} players for this ruleset',
  'room.tableStatus': 'Table status', 'room.readyCount': '{ready}/{total} ready',
  'room.capacityWarning': 'Basic currently supports {min}–{max} players in this mode.', 'room.start': 'Start game',
  'room.unready': 'Not ready', 'room.ready': 'Ready', 'room.leave': 'Leave table',
  'room.waitAll': 'Waiting for everyone to get ready.', 'room.you': 'You', 'room.host': 'Host',
  'room.readyStatus': 'Ready', 'room.waitingStatus': 'Waiting', 'room.kick': 'Remove from table',
  'draft.secret': 'Secret draft', 'draft.title': 'Choose your gunslinger',
  'draft.description': 'Choose {count} character(s). Opponents will not see your picks until everyone locks in.',
  'draft.chosen': 'chosen', 'draft.choice': 'PICK {number}', 'draft.selected': 'Selected',
  'draft.locked': 'Choice locked — waiting for everyone.', 'draft.selectedCount': 'Selected {selected}/{total}',
  'draft.hp': 'Starting health preview', 'draft.sending': 'Sending…', 'draft.lockedButton': 'Locked in',
  'draft.confirm': 'Lock in character',
  'game.leave': '← Leave table', 'game.room': 'Room {code}', 'game.turn': '{name}’s turn',
  'game.deck': 'Deck', 'game.log': 'Log', 'game.online': 'Online', 'game.reconnecting': 'Reconnecting',
  'game.sending': 'Sending…', 'game.draw': 'Draw pile · {count}', 'game.discard': 'Discard pile · {count}',
  'game.pendingMe': 'Your response is needed', 'game.waiting': 'Waiting for {name} to respond…',
  'game.noEvents': 'No new events.', 'game.logTitle': 'Game log', 'game.status': 'Status',
  'game.deckStatus': '{deck} cards remain in the deck. {discard} in the discard pile.', 'game.character': 'Character(s): {names}',
  'game.rangeDistance': 'Distance {distance} · Range {range}', 'game.currentRange': 'Bang! range {range}', 'game.rangeWithin': 'In range', 'game.rangeOutside': 'Out of range', 'game.hiddenOverflow': '+{count}',
  'game.targetConfirm': 'Confirm play', 'game.noTarget': 'No valid target for this card right now.',
  'game.pickTarget': 'Choose a highlighted gunslinger at the table.', 'game.takeFrom': 'Take a card from',
  'game.discardFrom': 'Choose a card to discard from', 'game.chooseTableCard': 'Choose a table card from {name}',
  'game.serverChooses': 'The server will choose a card according to the rules.', 'game.cancel': 'Cancel selection', 'game.playConfirm': 'Play card',
  'game.costCard': 'Choose another card from hand to discard with it', 'game.pickTargetSource': 'Choose where to discard from', 'game.tableCards': 'Usable cards on your table',
  'game.hand': 'Your hand', 'game.sidPick': 'Choose two healing cards · {count}/2',
  'game.yourTurn': 'Your turn — play a card', 'game.waitResponse': 'Waiting for your response',
  'game.notTurn': 'Not your turn', 'game.noCards': 'No cards in hand', 'game.sidCancel': 'Cancel Sid Ketchum',
  'game.sidHeal': 'Sid Ketchum · heal 1', 'game.sidConfirm': 'Discard 2 cards · Confirm', 'game.endTurn': 'End turn',
  'game.out': 'ELIMINATED', 'game.noGear': 'No equipment', 'game.hiddenCard': 'Face-down card',
  'game.hiddenCards': '{count} face-down cards', 'game.gunslinger': 'A gunslinger', 'game.otherPlayer': 'another player',
  'game.event.played': '{name} played {card}', 'game.event.damage': '{name} took {count} damage',
  'game.event.heal': '{name} healed {count}', 'game.event.eliminated': '{name} was eliminated',
  'game.event.turn': '{name}’s turn', 'game.event.finished': 'Game over',
  'game.event.dynamite': '{name} was hurt by Dynamite!', 'game.event.discard': '{name} discarded a card',
  'stage.damage': '{name} took {count} damage', 'stage.heal': '{name} healed {count}',
  'stage.dynamite': 'Dynamite exploded!', 'stage.eliminated': '{name} was eliminated',
  'stage.finished': 'Game over', 'stage.played': '{name} played {card}', 'stage.card': 'A card was played',
  'pending.bang': 'You are being shot at!', 'pending.duel': 'A duel',
  'pending.indians': 'The Indians attack', 'pending.lethal': 'You are about to be eliminated — act now!',
  'pending.discard': 'Discard down to your hand limit', 'pending.modifier': 'Choose a draw ability',
  'pending.kit': 'Kit Carlson looks at the top 3 cards', 'pending.jesse': 'Jesse Jones takes the first card',
  'pending.pedro': 'Pedro Ramirez takes the first card', 'pending.store': 'Pick a card from General Store',
  'pending.lucky': 'Lucky Duke chooses an outcome', 'pending.luckySuccess': 'Success', 'pending.luckyFail': 'Failure',
  'pending.brawl': 'Brawl: choose how the target discards',
  'pending.missed': 'Play Missed!', 'pending.bangAsMissed': 'Use Bang! to dodge', 'pending.barrel': 'Try Barrel',
  'pending.pass': 'Take the hit', 'pending.bangCard': 'Bang!', 'pending.damage': 'Take 1 damage',
  'pending.brawlHand': 'Discard 1 random card from the target hand',
  'pending.beerSave': 'Drink Beer to stay alive', 'pending.sidHint': 'Or choose 2 cards for Sid Ketchum to heal 1 ({count}/2)',
  'pending.sidUse': 'Use Sid Ketchum', 'pending.accept': 'Accept defeat',
  'pending.pickCount': 'Choose exactly {count} card(s) ({selected}/{count})', 'pending.confirm': 'Confirm',
  'pending.deck': 'Draw from deck', 'pending.discardPile': 'Take from discard pile',
  'pending.discardCard': 'Discard {card}', 'pending.takeFromPlayer': 'Take a card from {name}',
  'pending.modifier.blackJack': 'Black Jack · draw extra if red', 'pending.modifier.jesse': 'Jesse Jones · take from another player',
  'pending.modifier.kit': 'Kit Carlson · look at 3, keep 2', 'pending.modifier.pedro': 'Pedro Ramirez · take from discard',
  'game.table': 'Cards on table', 'game.turnChip': 'TURN',
  'result.hp': '{hp} HP', 'admin.expiryLabel': 'Expires',
  'result.finished': 'Game over', 'result.win': 'You won!', 'result.lose': 'This one was not yours.',
  'result.sheriff': 'The Sheriff and deputies held the West.',
  'result.outlaws': 'The outlaws took control of the town.', 'result.renegade': 'The Renegade was the last one standing.',
  'result.ffa': 'The last gunslinger standing wins.', 'result.roles': 'Roles revealed',
  'result.noRole': 'No role', 'result.rematch': 'Play another game',
  'role.sheriff': 'Sheriff', 'role.deputy': 'Deputy', 'role.outlaw': 'Outlaw', 'role.renegade': 'Renegade',
  'admin.title': 'Administration', 'admin.description': 'Manage invite codes and accounts.',
  'admin.createInvite': 'Create invite', 'admin.maxUses': 'Maximum uses', 'admin.expiresIn': 'Expires in (days)',
  'admin.neverExpiresPlaceholder': 'Blank = never expires', 'admin.note': 'Note', 'admin.create': 'Create code',
  'admin.invites': 'Invites ({count})', 'admin.loadingInvites': 'Loading invites…',
  'admin.noInvites': 'No invites yet.', 'admin.uses': '{used}/{max} uses',
  'admin.disabled': 'Disabled', 'admin.enabled': 'Enabled', 'admin.expiry': 'Expires: {date}',
  'admin.neverExpires': 'Never expires', 'admin.save': 'Save', 'admin.cancel': 'Cancel',
  'admin.edit': 'Edit', 'admin.enable': 'Enable', 'admin.disable': 'Disable',
  'admin.invalidInvite': 'Invalid values: 1–100 uses, at least 1 day, or leave expiry blank.',
  'admin.accounts': 'Accounts ({count})', 'admin.loadingUsers': 'Loading accounts…',
  'admin.player': 'Player',
  'language.label': 'Language', 'language.vi': 'Tiếng Việt', 'language.en': 'English',
  'error.auth.INVALID_INPUT': 'Invalid information. Check your username and password, then try again.',
  'error.auth.INVITE_INVALID': 'Invite code is invalid or disabled.', 'error.auth.INVITE_EXHAUSTED': 'This invite code has no uses remaining.',
  'error.auth.INVITE_EXPIRED': 'This invite code has expired.', 'error.auth.USERNAME_TAKEN': 'That username is already taken.',
  'error.auth.INVALID_CREDENTIALS': 'Incorrect username or password.', 'error.auth.UNAUTHORIZED': 'Your session has expired. Please sign in again.',
  'error.INTERNAL': 'Something went wrong. Please try again.', 'error.room.ALREADY_IN_ROOM': 'You are already in another room.',
  'error.room.ROOM_NOT_FOUND': 'No room was found with that code.', 'error.room.ROOM_FULL': 'The room is full.',
  'error.room.ROOM_STARTED': 'The room has already started.', 'error.room.ROOM_PLAYING': 'This cannot be done while the game is in progress.',
  'error.room.NOT_HOST': 'Only the host can do that.', 'error.room.NOT_READY': 'Someone is not ready yet.',
  'error.room.INVALID_PLAYER_COUNT': 'The player count does not fit this ruleset.', 'error.room.PLAYER_NOT_FOUND': 'Player not found.',
  'error.room.CANNOT_KICK_SELF': 'You cannot remove yourself.', 'error.room.INVALID_MODE': 'Invalid game mode.',
  'error.room.INVALID_PACKS': 'The selected expansion pack is invalid or not ready.',
  'error.room.GAME_NOT_ACTIVE': 'The game has not started.', 'error.room.ROOM_NOT_FINISHED': 'The game is not over yet.',
  'error.room.DISCONNECTED': 'Connection to the server lost. Reconnecting…',
  'error.game.INVALID_ACTION': 'Invalid action.', 'error.game.NOT_YOUR_TURN': 'It is not your turn.',
  'error.game.NOT_YOUR_PENDING': 'Another player needs to respond to this action.', 'error.game.INVALID_TARGET': 'Invalid target.',
  'error.game.OUT_OF_RANGE': 'That target is out of range.', 'error.game.CARD_NOT_IN_HAND': 'That card is no longer in your hand.',
  'error.game.INVALID_DRAFT_PICK': 'Invalid character selection.', 'error.game.DRAFT_ALREADY_CHOSEN': 'You have already chosen a character.',
  'error.game.GAME_NOT_IN_DRAFT': 'The character draft has ended.',
  'error.game.INSUFFICIENT_CHARACTERS': 'Not enough characters for this player count; reduce the player count or disable a mode/pack.',
  'error.game.DUPLICATE_CARD_IN_PLAY': 'You already have a card of that type in play.', 'error.game.BANG_LIMIT': 'You have already played Bang! this turn.',
  'error.game.CARD_UNPLAYABLE': 'That card cannot be played right now.', 'error.game.GAME_OVER': 'The game is over.',
  'error.game.INVALID_CARD_ID': 'Selected card not found.', 'error.game.NO_BARREL': 'No available Barrel to use.',
  'error.game.ALREADY_USED_BARREL': 'That Barrel was already used to dodge this shot.',
  'error.game.CANNOT_SID_HEAL': 'Sid Ketchum needs exactly 2 cards and missing health to heal.',
  'error.game.INVALID_CARDS': 'Invalid number of selected cards.',
  'error.game.PENDING_MISMATCH': 'The response state changed. Check the table and try again.',
  'error.admin.FORBIDDEN': 'Your account does not have admin access.', 'error.admin.NOT_FOUND': 'Invite code not found.',
  'error.auth.fallback': 'Sign-in or registration failed. Please try again.',
  'error.room.fallback': 'The action failed. Please try again.', 'error.game.fallback': 'The in-game action failed. Please try again.',
  'error.lobby.codeRequired': 'Enter a room code to join.',
  'error.login.credentialsRequired': 'Enter your username and password.',
  'error.admin.invalidInvite': 'Invalid values: 1–100 uses, at least 1 day, or leave expiry blank.',
} as const;

export type TranslationKey = keyof typeof vi;
export type TranslationParams = Record<string, string | number>;

export function applyLanguageToDocument(language: Language, root: Pick<HTMLElement, 'lang'>): void {
  root.lang = language;
}
type StorageLike = Pick<Storage, 'getItem'>;
type WritableStorageLike = Pick<Storage, 'setItem'>;

export function readLanguage(storage?: StorageLike | null): Language {
  try {
    const target = storage === undefined ? globalThis.localStorage : storage;
    return target?.getItem(LANGUAGE_STORAGE_KEY) === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

export function persistLanguage(language: Language, storage?: WritableStorageLike | null): void {
  try {
    const target = storage === undefined ? globalThis.localStorage : storage;
    target?.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Language selection still works for this session when storage is unavailable.
  }
}

export function translate(language: Language, key: TranslationKey, params: TranslationParams = {}): string {
  return (language === 'en' ? en[key] : vi[key]).replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

interface LanguageContextValue {
  language: Language;
  setLanguage(language: Language): void;
  t(key: TranslationKey, params?: TranslationParams): string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<Language>(() => readLanguage());
  useEffect(() => {
    applyLanguageToDocument(language, document.documentElement);
  }, [language]);
  const setLanguage = (next: Language) => {
    persistLanguage(next);
    updateLanguage(next);
  };
  const value = useMemo<LanguageContextValue>(() => ({ language, setLanguage, t: (key, params) => translate(language, key, params) }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}
