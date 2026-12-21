SET ANSI_NULLS ON; SET ANSI_WARNINGS ON; SET ANSI_PADDING ON; SET QUOTED_IDENTIFIER ON; SET CONCAT_NULL_YIELDS_NULL ON; SET ARITHABORT ON; SET NUMERIC_ROUNDABORT OFF;
SET NOCOUNT ON;
SET XACT_ABORT ON;
CREATE TABLE #Source (
    invoice int PRIMARY KEY, subtotal bigint NOT NULL,
    tax bigint, amount bigint NOT NULL, route varchar(10) NOT NULL
);
INSERT #Source
SELECT * FROM OPENJSON(@ocr,'$.records') WITH (
 invoice int '$.fields.INVOICE', subtotal bigint '$.fields.SUBTOTAL',
 tax bigint '$.fields.TAX', amount bigint '$.fields.TOTAL', route varchar(10) '$.route'
);
IF (SELECT COUNT(*) FROM #Source) <> 30 OR EXISTS (
 SELECT 1 FROM #Source WHERE route <>
 CASE WHEN tax IS NULL OR subtotal+tax<>amount THEN 'review' ELSE 'matched' END
) THROW 51000,'Unexpected OCR fixture or routing drift',1;

-- Disposable instance only. Keep the payload off the covering index.
CREATE TABLE dbo.Inbox (
 id int PRIMARY KEY CLUSTERED, tenant int NOT NULL, received datetime2(0) NOT NULL,
 invoice int NOT NULL, pending bit NOT NULL, amount bigint NOT NULL,
 evidence char(100) NOT NULL
);
WITH digits AS (SELECT d FROM (VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9)) v(d)),
numbers AS (
 SELECT a.d+10*b.d+100*c.d+1000*d.d+10000*e.d+100000*f.d AS n
 FROM digits a CROSS JOIN digits b CROSS JOIN digits c
 CROSS JOIN digits d CROSS JOIN digits e CROSS JOIN digits f
)
INSERT dbo.Inbox
SELECT n, n%20, DATEADD(second,n,'20260101'), invoice,
 CASE WHEN route='review' AND (n/20)%17=0 THEN 1 ELSE 0 END, amount, 'synthetic'
FROM numbers JOIN #Source ON invoice=234500+(n/20)%30;
IF @@ROWCOUNT<>1000000 THROW 51001,'Seed failed',1;
GO
CREATE PROCEDURE dbo.ReviewQueue @tenant int, @start datetime2(0)
AS
 SELECT TOP (50) id, received, invoice, amount
 FROM dbo.Inbox
 WHERE tenant=@tenant AND pending=1
 AND received>=@start AND received<DATEADD(day,1,@start)
 ORDER BY received, id OPTION (MAXDOP 1);
GO
CREATE TABLE #before(id int PRIMARY KEY, received datetime2, invoice int, amount bigint);
SELECT * INTO #after FROM #before;
PRINT 'BASELINE';
SET STATISTICS IO ON;
INSERT #before EXEC dbo.ReviewQueue 7,'20260106';
SET STATISTICS IO OFF;
CREATE INDEX IX_Pending ON dbo.Inbox(tenant,received,id)
 INCLUDE(invoice,amount) WHERE pending=1;
PRINT 'TUNED';
SET STATISTICS IO ON;
INSERT #after EXEC dbo.ReviewQueue 7,'20260106';
SET STATISTICS IO OFF;
IF (SELECT COUNT(*) FROM #before)<>50 OR
 EXISTS (SELECT * FROM #before EXCEPT SELECT * FROM #after) OR
 EXISTS (SELECT * FROM #after EXCEPT SELECT * FROM #before)
 THROW 51002,'Queue differs',1;
SELECT name, row_count, used_page_count*8 AS used_kib
FROM sys.dm_db_partition_stats p JOIN sys.indexes i
 ON i.object_id=p.object_id AND i.index_id=p.index_id
WHERE i.object_id=OBJECT_ID('dbo.Inbox');
PRINT 'PARITY_OK';
