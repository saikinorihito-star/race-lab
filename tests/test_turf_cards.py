import unittest
from scripts.turf_cards import parse_card


class TurfCards(unittest.TestCase):
    def test_filters_and_scratches(self):
        path = '/JRADB/accessD.html?CNAME=pw01dde0106202605071120261226/A3'
        event = '''<h2><span class="race_name">試験重賞<span><img src="/grade/icon_grade_g3.png"></span></span></h2>
        <div class="cell course">1,800メートル（芝・右）</div>'''
        rows = ''.join(f'''<tr><td class="waku"><img alt="枠{i}"></td><td class="num">{i}</td>
               <td class="horse"><div class="name"><a>テスト{i}</a></div>{status}</td>
               <td class="past p1">過去の取消</td></tr>''' for i, status in enumerate(('', '取消', '競走除外'), 1))
        result = parse_card(path, event+rows)
        self.assertEqual(result['entries'], [[1, 1, 'テスト1'], [2, 2, 'テスト2', '取消'], [3, 3, 'テスト3', '除外']])
        for other in ['ダート', '障害・芝']:
            self.assertIsNone(parse_card(path, event.replace('芝', other)+rows))
        self.assertIsNone(parse_card(path, event.replace('icon_grade_g3', 'icon_grade_jg3')+rows))
        with self.assertRaises(ValueError):
            parse_card(path, event+rows.replace('class="num"', 'class="blank"', 1))
