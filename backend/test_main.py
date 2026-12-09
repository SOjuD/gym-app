import os,tempfile,unittest
from pathlib import Path
from fastapi.testclient import TestClient
from backend import main
class TestAPI(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.old=main.DATA,main.DB
        main.DATA=Path(self.temp.name)
        main.DB=main.DATA/'test.sqlite'
        self.client=TestClient(main.app)
    def tearDown(self):
        main.DATA,main.DB=self.old
        self.temp.cleanup()
    def test_plan_and_save(self):
        p=self.client.get('/api/v1/plan').json()
        self.assertEqual(sum(len(d['exercises']) for d in p['days']),19)
        self.assertEqual(sum(e['sets'] for d in p['days'] for e in d['exercises']),57)
        w={'id':'test','day':'PUSH','startedAt':'2026-12-08T10:00:00Z','completedAt':'2026-12-08T11:00:00Z','sets':[{'exerciseId':'chest_press','number':1,'weight':40,'reps':10}]}
        for _ in range(2):
            self.assertEqual(self.client.put('/api/v1/workouts/test',json=w).status_code,200)
        self.assertEqual(len(self.client.get('/api/v1/workouts').json()),1)
        self.assertEqual(self.client.get('/api/v1/integrations/ha/status').json()['next_workout'],'PULL')
        w['sets'][0]['reps']=12
        self.assertEqual(self.client.put('/api/v1/workouts/test',json=w).status_code,409)
        w['sets'][0]['number']=99
        self.assertEqual(self.client.put('/api/v1/workouts/test',json=w).status_code,422)
