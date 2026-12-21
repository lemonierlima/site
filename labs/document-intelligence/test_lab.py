import unittest, httpx
from benchmark import invoice
from engine import evaluate

class Checks(unittest.TestCase):
    def test_conservative(self):
        lines=invoice(0)[1]
        self.assertIn('confidence',evaluate(lines,40)['flags'])
        self.assertIn('ambiguous',evaluate(lines+[lines[-1]],95)['flags'])
        self.assertIn('format',evaluate(lines+['extra'],95)['flags'])

    def test_pipeline(self):
        with httpx.Client(base_url='http://localhost:8000',timeout=20) as c:
            self.assertEqual(c.post('/invoices',content=b'bad').status_code,422)
            for i,flag in enumerate([None,'arithmetic','missing']):
                data=invoice(i)[0]
                record=c.post('/invoices',content=data).raise_for_status().json()
                self.assertEqual(record,c.post('/invoices',content=data).json())
                self.assertEqual(record['route'],'review' if flag else 'matched')
                if flag:
                    self.assertIn(flag,record['flags'])
                    key=record['id']
                    self.assertIn(key,[r['id'] for r in c.get('/review').json()])
                    body={'decision':'rejected','reason':flag}
                    self.assertEqual(c.post('/review/'+key,json=body).status_code,200)
                    self.assertEqual(c.post('/review/'+key,json=body).status_code,409)
                    self.assertEqual(c.get('/invoices/'+key).json()['reason'],flag)
