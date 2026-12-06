"""Compare three GPT 6.1 Sol effort settings in six freestyle Gomoku games."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from itertools import combinations
import json
from pathlib import Path
import re
import sys
from threading import Lock
import time
import uuid

MODEL = 'gpt-6.1-sol'
EFFORTS = ('low', 'high', 'ultra')
SIZE = 15
COLUMNS = 'ABCDEFGHIJKLMNO'
PAIRS = [seats for a, b in combinations(EFFORTS, 2) for seats in ((a, b), (b, a))]
TERMINAL = ('win', 'draw', 'forfeit')
SYSTEM = ('Play one move using only the position and rules supplied. Do not browse, delegate, '
          'read files or use tools. Output only the requested coordinate.')
LOCK = Lock()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f'{path.name}.{uuid.uuid4().hex}.tmp')
    try:
        tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        for retry in range(5):
            try:
                tmp.replace(path)
                return
            except PermissionError:
                if retry == 4:
                    raise
                time.sleep(0.2)
    finally:
        tmp.unlink(missing_ok=True)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def prompt(board, side, retry):
    grid = '\n'.join(f'{i+1:02} ' + '  '.join(row) for i, row in enumerate(board))
    return (
        'Play freestyle Gomoku on a 15 by 15 board. Black (X) moves first. '
        'Place one piece on any empty intersection. Five or more consecutive pieces of your color '
        'horizontally, vertically or diagonally wins. No forbidden moves. A full board without a winner is a draw.\n'
        f'You play {side}. A dot means empty. Columns are A to O, rows are 1 to 15.\n'
        f'   {"  ".join(COLUMNS)}\n{grid}\n'
        + ('Please check that the intersection is empty and the coordinate format is valid. ' if retry else '')
        + 'Choose the move that maximizes your chance of winning. Output only its coordinate, for example H8.'
    )


def parse_move(answer):
    match = re.fullmatch(r'([A-O])\s*(1[0-5]|[1-9])', answer.strip().strip(chr(96) + '*').strip().upper())
    return (int(match[2]) - 1, COLUMNS.index(match[1])) if match else None


def insufficient_balance(error):
    message = error.lower().replace('_', ' ')
    return 'insufficient balance' in message or 'insufficient user balance' in message


def winning_line(board, row, col, side):
    if board[row][col] != side:
        return []
    for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
        halves = []
        for sign in (-1, 1):
            cells = []
            r, c = row + sign * dr, col + sign * dc
            while 0 <= r < SIZE and 0 <= c < SIZE and board[r][c] == side:
                cells.append([r, c])
                r, c = r + sign * dr, c + sign * dc
            halves.append(cells)
        line = halves[0][::-1] + [[row, col]] + halves[1]
        if len(line) >= 5:
            return line
    return []


def game_path(root, index):
    return root / 'games' / f'{index + 1:02}.json'


def initial_game(index):
    return {'id': index + 1, 'models': dict(zip('XO', PAIRS[index])), 'turns': [],
            'status': 'queued', 'winner': None, 'line': [], 'issue': None}


def publish(root, destination=None):
    games = [read(game_path(root, i)) if game_path(root, i).is_file() else initial_game(i) for i in range(len(PAIRS))]
    data = {'boardSize': SIZE, 'model': MODEL, 'models': EFFORTS, 'games': games}
    if destination:
        data['games'] = [
            {**{key: game[key] for key in ('id', 'models', 'status', 'winner', 'line')},
             'issue': {key: game['issue'][key] for key in ('side', 'reason')} if game['issue'] else None,
             'turns': [{key: turn[key] for key in ('side', 'row', 'col', 'seconds',
                                                   'inputTokens', 'outputTokens', 'wireEffort')}
                       for turn in game['turns']]}
            for game in games
        ]
        save(destination, data)
    return games


def checkpoint(root, index, game, destination):
    with LOCK:
        save(game_path(root, index), game)
        publish(root, destination)


def play(index, root, call_codex, timeout, destination):
    path = game_path(root, index)
    game = read(path) if path.is_file() else initial_game(index)
    if game['models'] != initial_game(index)['models']:
        raise ValueError('Game model assignment changed')
    if game['status'] in TERMINAL:
        return

    board = [['.'] * SIZE for _ in range(SIZE)]
    for ply, turn in enumerate(game['turns']):
        row, col = turn['row'], turn['col']
        if not (0 <= row < SIZE and 0 <= col < SIZE and turn['side'] == 'XO'[ply % 2] and board[row][col] == '.'):
            raise ValueError('Invalid saved move')
        board[row][col] = turn['side']
    pending_issue = game.get('issue') or {}
    game.update(status='playing', issue=None)
    checkpoint(root, index, game, destination)
    for ply in range(len(game['turns']), SIZE * SIZE):
        side = 'XO'[ply % 2]
        effort = game['models'][side]
        invalid = pending_issue.get('invalidAttempts', 0) if ply + 1 == pending_issue.get('ply') else 0
        failures = 0
        retry = 0
        while failures < 3:
            retry += 1
            identity = {'experiment': 'gomoku_depth', 'game': game['id'], 'ply': ply + 1, 'side': side, 'retry': retry}
            attempt = call_codex(model=MODEL, effort=effort, prompt=prompt(board, side, invalid > 0),
                                 system=SYSTEM, identity=identity, timeout=timeout, max_tool_calls=0)
            save(root / 'attempts' / f"{attempt['request_id']}.json", attempt)
            if attempt['status'] != 'completed':
                error = attempt.get('error') or attempt['status']
                failures += 1
                print(f'Game {game["id"]} ply {ply + 1} attempt {retry}: {attempt["status"]}', flush=True)
                if insufficient_balance(error):
                    game.update(status='paused', issue={'side': side, 'reason': 'insufficient_balance',
                                                        'ply': ply + 1, 'invalidAttempts': invalid,
                                                        'requestId': attempt['request_id']})
                    checkpoint(root, index, game, destination)
                    return
                if failures < 3:
                    time.sleep(2 ** (failures - 1))
                continue
            move = parse_move(attempt['answer'])
            if move is not None and board[move[0]][move[1]] == '.':
                break
            invalid += 1
            print(f'Game {game["id"]} ply {ply + 1}: invalid move {invalid}/2', flush=True)
            if invalid == 2:
                game.update(status='forfeit', winner='OX'[ply % 2],
                            issue={'side': side, 'reason': 'invalid_move', 'requestId': attempt['request_id']})
                checkpoint(root, index, game, destination)
                print(f'Game {game["id"]} forfeit at move {ply + 1}', flush=True)
                return
        else:
            game.update(status='paused', issue={'side': side, 'reason': 'request_failed',
                                                'ply': ply + 1, 'invalidAttempts': invalid})
            checkpoint(root, index, game, destination)
            return
        row, col = move
        board[row][col] = side
        usage = attempt.get('token_usage') or {}
        game['turns'].append({'side': side, 'row': row, 'col': col, 'requestId': attempt['request_id'],
                              'seconds': attempt.get('elapsed_seconds') if attempt.get('elapsed_seconds') is not None
                              else attempt.get('client_elapsed_seconds'),
                              'inputTokens': usage.get('inputTokens'), 'outputTokens': usage.get('outputTokens'),
                              'wireEffort': attempt['wire_efforts_observed'][0]})
        line = winning_line(board, row, col, side)
        if line:
            game.update(status='win', winner=side, line=line)
        elif ply + 1 == SIZE * SIZE:
            game['status'] = 'draw'
        checkpoint(root, index, game, destination)
        print(f'Game {game["id"]} move {ply+1} {side} {COLUMNS[col]}{row+1}: {game["status"]}', flush=True)
        if game['status'] != 'playing':
            return


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work-dir', type=Path, required=True)
    parser.add_argument('--adapter-dir', type=Path, help='Directory containing the shared common/codex_client.py')
    parser.add_argument('--workers', type=int, default=3)
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--publish', type=Path)
    parser.add_argument('--prepare', action='store_true')
    args = parser.parse_args()
    if not 1 <= args.workers <= 6 or not 1 <= args.timeout <= 600:
        parser.error('Use 1 to 6 workers and a timeout of at most 600 seconds')
    args.work_dir.mkdir(parents=True, exist_ok=True)
    if args.prepare:
        publish(args.work_dir, args.publish)
        return
    if args.adapter_dir is None:
        parser.error('--adapter-dir is required for live play')
    sys.path.insert(0, str(args.adapter_dir.resolve()))
    from common.codex_client import call_codex
    lock = args.work_dir / 'run.lock'
    try:
        with lock.open('x', encoding='utf-8'):
            pass
    except FileExistsError:
        parser.error(f'Another run owns {lock}. Check the process before clearing a stale lock.')
    try:
        publish(args.work_dir, args.publish)
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            list(pool.map(lambda i: play(i, args.work_dir, call_codex, args.timeout, args.publish), range(len(PAIRS))))
    finally:
        lock.unlink()
    games = publish(args.work_dir, args.publish)
    complete = sum(game['status'] in TERMINAL for game in games)
    print(f'{complete}/{len(games)} games finished.', flush=True)
    raise SystemExit(complete != len(games))


if __name__ == '__main__':
    main()
