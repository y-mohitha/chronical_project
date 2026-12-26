// Mockup data: figures worked out by hand from filings.json, in lakh. The real build computes all of this.
const Y=[
{y:'2016-17',r:18.4,p:-3.1,t:'Opens for business',s:'Meera Joshi and Arvind Rao start the company in July 2016 with ₹1 lakh of capital. The first year ends in a small loss.',f:[['11 Jul 2016','Incorporation'],['28 Oct 2017','Accounts'],['26 Nov 2017','Annual return']]},
{y:'2017-18',r:96.4,p:4.1,t:'First profit',s:'Sales grow about five times and the company makes money for the first time.',f:[['30 Oct 2018','Accounts'],['29 Nov 2018','Annual return']]},
{y:'2018-19',r:214.7,p:18.2,t:'Raises ₹45 lakh',s:'The company issues 15,000 new shares in February 2019. Sales more than double.',f:[['15 Feb 2019','Share allotment'],['29 Oct 2019','Accounts, sent twice']]},
{y:'2019-20',r:198.3,p:-22.6,t:'The setback',s:'Sales slip 8% and the company loses ₹22.6 lakh. In January 2020 a ₹1.2 crore loan from Sample Bank is registered.',f:[['20 Jan 2020','Loan registered'],['12 Jan 2021','Accounts']]},
{y:'2020-21',r:null,p:null,t:'No accounts on file',s:'Arvind Rao leaves the board and Farah Khan joins, both filed on 2 December 2020. We can’t tell how the business did.',k:'gap',n:'Left blank. We don’t guess missing years.',f:[['2 Dec 2020','Director left'],['2 Dec 2020','Director joined']]},
{y:'2021-22',r:412.9,p:29.8,t:'Back in profit, at twice the size',s:'Sales are double what they were before the gap.',k:'rev',n:'Accounts were revised after seven weeks. We use the revised ones.',f:[['27 Oct 2022','Accounts, replaced'],['15 Dec 2022','Accounts, revised']]},
{y:'2022-23',r:638,p:54,t:'Sales up 55%',s:'Profit nearly doubles. The company now has five shareholders, up from two in 2018.',f:[['29 Oct 2023','Accounts'],['28 Nov 2023','Annual return']]},
{y:'2023-24',r:891,p:77,t:'Sales up 40%',s:'The climb continues, if we have read this filing correctly.',k:'fix',n:'Filed as ₹8.91 lakh. We read it as ₹8.91 crore.',f:[['30 Oct 2024','Accounts']]},
{y:'2024-25',r:1124.6,p:102.3,t:'Best year yet',s:'Sales rise another 26%, and profit passes ₹1 crore for the first time.',f:[['30 Oct 2025','Accounts']]}];
const money=v=>{if(v==null)return'Not filed';const a=Math.abs(v);return(v<0?'−':'')+(a>=100?'₹'+(a/100).toFixed(2)+'\u00a0crore':'₹'+a+'\u00a0lakh')};
const NOTES=[
{h:'The 2023-24 accounts are probably in the wrong unit',a:'₹8.91 lakh',b:'₹8.91 crore',w:'Read as filed, sales would fall 99% and then rise 126 times. Read in crore, they sit neatly between ₹6.38 crore and ₹11.25 crore.',c:'Please check',id:'fix'},
{h:'A loan was repaid before it was taken',a:'Repaid 30 Jun 2019',b:'Date not trusted',w:'The loan was only registered on 20 January 2020. The filing number suggests the repayment came in 2023, so the year may be mistyped. We show the loan as repaid, date unclear.',c:'Please check',id:'loan'},
{h:'The 2020-21 accounts are missing',a:'Nothing filed',b:'Left blank',w:'We leave the year empty and don’t compare growth across it.',c:'Please check',id:'gap'},
{h:'The 2021-22 accounts were filed twice, with different numbers',a:'₹4.03 crore',b:'₹4.13 crore',w:'The second set is marked “Revised”. Sales went up by ₹10 lakh and profit came down by ₹1.7 lakh.',c:'Settled',id:'rev'},
{h:'One filing appears twice',a:'S1081, two copies',b:'Counted once',w:'Same number, same figures. Only the way the date is written differs.',c:'Settled',id:'dup'},
{h:'Amounts come in rupees, lakh and crore',a:'Three units',b:'One scale',w:'Everything on this page is converted, so the bars can be compared.',c:'Settled',id:'unit'}];
