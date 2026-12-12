# Independent exact arithmetic; extracted from HTML_DBMS tests/compare_excel.py.
import re
from decimal import Decimal
def fold(v):return str(v if v is not None else '').strip().casefold()
def exact_result(value):
 # BigInt is serialized as a canonical decimal STRING, never a JSON number.
 # Reject floats, booleans, exponent notation, leading zeroes, sign '+', negative zero.
 assert type(value) is str and re.fullmatch(r'0|-?[1-9][0-9]*',value),'Noncanonical exact money result'
 return int(value)

def assert_result_contract():
 for bad in (True,False,None,0,1,1.1,Decimal('1.1'),'1.1','1e0','+1','01','-0',' 1','1\n','١'):
  try:exact_result(bad)
  except AssertionError:continue
  raise AssertionError('Noncanonical result was accepted')
 for good,want in [('0',0),('1',1),('-1',-1),('18014398509481982',18014398509481982)]:
  assert exact_result(good)==want

def minor(value):
 assert isinstance(value,(Decimal,int)) and not isinstance(value,bool),'Invalid exact source money'
 d=Decimal(value)
 assert d.is_finite(),'Nonfinite source money'
 n,dn=d.as_integer_ratio()
 assert n*100%dn==0,'Sub-cent source value'
 result=n*100//dn
 return result

def oracle(raw,selected,categories,mode,period):
 # Compute directly from original workbook cells, never JS views or formula caches.
 totals={fold(c):[0,0] for c in categories}
 for date,to_type,to,category,from_type,source,amount,dd in raw:
  if not period['fromSerial']<=date<=period['toSerial'] or fold(dd)!='да':continue
  if mode=='participants':
   if fold(to)==selected and fold(from_type)=='участник' and fold(source) in totals:totals[fold(source)][0]+=amount
   if fold(source)==selected and fold(to_type)=='участник' and fold(to) in totals:totals[fold(to)][1]+=amount
  else:
   target=fold(category)
   assert target in totals,'Source category absent'
   if fold(to_type if mode=='entityType' else to)==selected:totals[target][0]+=amount
   if fold(from_type if mode=='entityType' else source)==selected:totals[target][1]+=amount
 return [(i,o,i-o) for i,o in totals.values()]

