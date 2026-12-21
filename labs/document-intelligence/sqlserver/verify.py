import re,sys
log=sys.stdin.read()
reads=[int(x) for x in re.findall(r"Table 'Inbox'.*?logical reads (\d+)",log)]
if 'PARITY_OK' not in log or len(reads)!=2 or not 0<reads[1]<reads[0]:
    sys.exit('Expected identical results and lower logical reads on Inbox')
print('Logical reads on Inbox',*reads)
