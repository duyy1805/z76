import ExcelJS from "exceljs";
import JSZip from "jszip";

const BRAND_BLUE = "1976D2";
const BRAND_GREEN = "00897B";
const HEADER_FILL = "0F4C81";
const LIGHT_BLUE = "EAF3FB";
const BORDER_COLOR = "D9E2F3";
const VND_FORMAT = "#,##0";

function toNumber(value) {
    return Number(value || 0);
}

function safeFilePart(value) {
    return String(value || "bao-cao")
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, "-")
        .trim()
        .toLowerCase();
}

function applyTitle(sheet, title, subtitle, endColumn) {
    sheet.mergeCells(1, 1, 1, endColumn);
    sheet.getCell("A1").value = title;
    sheet.getCell("A1").font = { name: "Arial", size: 16, bold: true, color: { argb: "172B4D" } };
    sheet.getCell("A1").alignment = { vertical: "middle" };
    sheet.getRow(1).height = 28;
    sheet.mergeCells(2, 1, 2, endColumn);
    sheet.getCell("A2").value = subtitle;
    sheet.getCell("A2").font = { name: "Arial", size: 10, italic: true, color: { argb: "52637A" } };
}

function applyHeader(row) {
    row.eachCell((cell) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.border = { bottom: { style: "thin", color: { argb: "FFFFFF" } } };
    });
    row.height = 28;
}

function applyDataRows(sheet, startRow, endRow, numericColumns = []) {
    for (let rowNumber = startRow; rowNumber <= endRow; rowNumber += 1) {
        const row = sheet.getRow(rowNumber);
        row.eachCell((cell) => {
            cell.font = { name: "Arial", size: 10, color: { argb: "1F2937" } };
            cell.alignment = { vertical: "middle" };
            cell.border = { bottom: { style: "hair", color: { argb: BORDER_COLOR } } };
        });
        numericColumns.forEach((column) => {
            row.getCell(column).numFmt = VND_FORMAT;
            row.getCell(column).alignment = { horizontal: "right", vertical: "middle" };
        });
    }
}

function addTable(sheet, startRow, headers, rows, widths, numericColumns = []) {
    const headerRow = sheet.getRow(startRow);
    headerRow.values = headers;
    applyHeader(headerRow);
    rows.forEach((values, index) => {
        sheet.getRow(startRow + index + 1).values = values;
    });
    const endRow = startRow + rows.length;
    applyDataRows(sheet, startRow + 1, endRow, numericColumns);
    widths.forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
    sheet.autoFilter = { from: { row: startRow, column: 1 }, to: { row: endRow, column: headers.length } };
    sheet.views = [{ state: "frozen", ySplit: startRow }];
}

function escapeXml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;" }[character]));
}

function chartTitleXml(title) {
    return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="vi-VN" sz="1400" b="1"/><a:t>${escapeXml(title)}</a:t></a:r><a:endParaRPr lang="vi-VN"/></a:p></c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>`;
}

function stringCacheXml(rows) {
    return `<c:strCache><c:ptCount val="${rows.length}"/>${rows.map((row, index) => `<c:pt idx="${index}"><c:v>${escapeXml(row.label)}</c:v></c:pt>`).join("")}</c:strCache>`;
}

function numberCacheXml(rows) {
    return `<c:numCache><c:formatCode>#,##0</c:formatCode><c:ptCount val="${rows.length}"/>${rows.map((row, index) => `<c:pt idx="${index}"><c:v>${toNumber(row.value)}</c:v></c:pt>`).join("")}</c:numCache>`;
}

function barChartXml({ title, rows, categoryFormula, valueFormula, seriesFormula, color, horizontal = false, axisBase }) {
    const categoryAxisId = axisBase;
    const valueAxisId = axisBase + 1;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="vi-VN"/><c:roundedCorners val="0"/><c:chart>${chartTitleXml(title)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/><c:barChart><c:barDir val="${horizontal ? "bar" : "col"}"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>${seriesFormula}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Doanh thu (VND)</c:v></c:pt></c:strCache></c:strRef></c:tx><c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr><c:invertIfNegative val="0"/><c:cat><c:strRef><c:f>${categoryFormula}</c:f>${stringCacheXml(rows)}</c:strRef></c:cat><c:val><c:numRef><c:f>${valueFormula}</c:f>${numberCacheXml(rows)}</c:numRef></c:val></c:ser><c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls><c:gapWidth val="70"/><c:axId val="${categoryAxisId}"/><c:axId val="${valueAxisId}"/></c:barChart><c:catAx><c:axId val="${categoryAxisId}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horizontal ? "l" : "b"}"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:solidFill><a:srgbClr val="808080"/></a:solidFill></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"/></a:pPr><a:endParaRPr lang="vi-VN"/></a:p></c:txPr><c:crossAx val="${valueAxisId}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx><c:valAx><c:axId val="${valueAxisId}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horizontal ? "b" : "l"}"/><c:numFmt formatCode="#,##0,,,&quot; tỷ&quot;" sourceLinked="0"/><c:majorGridlines><c:spPr><a:ln><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill><a:prstDash val="dash"/></a:ln></c:spPr></c:majorGridlines><c:tickLblPos val="nextTo"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"/></a:pPr><a:endParaRPr lang="vi-VN"/></a:p></c:txPr><c:crossAx val="${categoryAxisId}"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/><c:showDLblsOverMax val="0"/></c:chart><c:printSettings><c:headerFooter/><c:pageMargins b="0.75" l="0.7" r="0.7" t="0.75" header="0.3" footer="0.3"/><c:pageSetup/></c:printSettings></c:chartSpace>`;
}

function doughnutChartXml({ title, rows, categoryFormula, valueFormula, seriesFormula }) {
    const colors = ["1976D2", "7B1FA2", "00897B", "EF6C00", "D32F2F", "5C6BC0", "6D4C41", "00838F"];
    const points = rows.map((_, index) => `<c:dPt><c:idx val="${index}"/><c:spPr><a:solidFill><a:srgbClr val="${colors[index % colors.length]}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:prstDash val="solid"/></a:ln></c:spPr></c:dPt>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="vi-VN"/><c:roundedCorners val="0"/><c:chart>${chartTitleXml(title)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/><c:doughnutChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>${seriesFormula}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Doanh thu (VND)</c:v></c:pt></c:strCache></c:strRef></c:tx>${points}<c:cat><c:strRef><c:f>${categoryFormula}</c:f>${stringCacheXml(rows)}</c:strRef></c:cat><c:val><c:numRef><c:f>${valueFormula}</c:f>${numberCacheXml(rows)}</c:numRef></c:val></c:ser><c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showLeaderLines val="1"/></c:dLbls><c:firstSliceAng val="0"/><c:holeSize val="58"/></c:doughnutChart></c:plotArea><c:legend><c:legendPos val="b"/><c:layout/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/><c:showDLblsOverMax val="0"/></c:chart><c:printSettings><c:headerFooter/><c:pageMargins b="0.75" l="0.7" r="0.7" t="0.75" header="0.3" footer="0.3"/><c:pageSetup/></c:printSettings></c:chartSpace>`;
}

function anchorXml({ relationshipId, name, fromCol, fromRow, toCol, toRow, objectId }) {
    return `<xdr:twoCellAnchor><xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${toCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${objectId}" name="${escapeXml(name)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${relationshipId}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
}

async function injectNativeCharts(buffer, typeRows, departmentRows) {
    const zip = await JSZip.loadAsync(buffer);
    const worksheetPath = "xl/worksheets/sheet2.xml";
    const worksheet = await zip.file(worksheetPath).async("string");
    zip.file(worksheetPath, worksheet.replace("</worksheet>", '<drawing r:id="rId1"/></worksheet>'));
    zip.file("xl/worksheets/_rels/sheet2.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);

    const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchorXml({ relationshipId: "rId1", name: "Doanh thu theo loại hình", fromCol: 0, fromRow: 3, toCol: 14, toRow: 20, objectId: 2 })}${anchorXml({ relationshipId: "rId2", name: "Tỷ trọng doanh thu", fromCol: 0, fromRow: 21, toCol: 7, toRow: 40, objectId: 3 })}${anchorXml({ relationshipId: "rId3", name: "Doanh thu theo bộ phận", fromCol: 7, fromRow: 21, toCol: 14, toRow: 40, objectId: 4 })}</xdr:wsDr>`;
    zip.file("xl/drawings/drawing1.xml", drawing);
    zip.file("xl/drawings/_rels/drawing1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart3.xml"/></Relationships>`);

    const typeEndRow = typeRows.length + 4;
    const departmentEndRow = departmentRows.length + 4;
    const typeCategoryFormula = `'Biểu đồ'!$Q$5:$Q$${typeEndRow}`;
    const typeValueFormula = `'Biểu đồ'!$R$5:$R$${typeEndRow}`;
    const typeSeriesFormula = `'Biểu đồ'!$R$4`;
    const departmentCategoryFormula = `'Biểu đồ'!$T$5:$T$${departmentEndRow}`;
    const departmentValueFormula = `'Biểu đồ'!$U$5:$U$${departmentEndRow}`;
    const departmentSeriesFormula = `'Biểu đồ'!$U$4`;
    zip.file("xl/charts/chart1.xml", barChartXml({ title: "Doanh thu theo loại hình", rows: typeRows, categoryFormula: typeCategoryFormula, valueFormula: typeValueFormula, seriesFormula: typeSeriesFormula, color: BRAND_BLUE, axisBase: 100001 }));
    zip.file("xl/charts/chart2.xml", doughnutChartXml({ title: "Tỷ trọng doanh thu", rows: typeRows, categoryFormula: typeCategoryFormula, valueFormula: typeValueFormula, seriesFormula: typeSeriesFormula }));
    zip.file("xl/charts/chart3.xml", barChartXml({ title: "Top 10 bộ phận theo doanh thu", rows: departmentRows, categoryFormula: departmentCategoryFormula, valueFormula: departmentValueFormula, seriesFormula: departmentSeriesFormula, color: BRAND_GREEN, horizontal: true, axisBase: 100101 }));

    const contentTypesPath = "[Content_Types].xml";
    const contentTypes = await zip.file(contentTypesPath).async("string");
    const chartOverrides = '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/><Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/><Override PartName="/xl/charts/chart3.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>';
    zip.file(contentTypesPath, contentTypes.replace("</Types>", `${chartOverrides}</Types>`));
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

function triggerDownload(buffer, fileName) {
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export async function buildRevenueDashboardExcel({ dashboard, filters, typeRows, departmentChartData, customerRows, revenueTypeLabel }) {
    const periodFrom = dashboard.period?.dateFrom || filters.dateFrom;
    const periodTo = dashboard.period?.dateTo || filters.dateTo;
    const periodText = `Kỳ dữ liệu: ${periodFrom} đến ${periodTo}`;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Z76";
    workbook.created = new Date();

    const overview = workbook.addWorksheet("Tổng quan", { views: [{ showGridLines: false }] });
    applyTitle(overview, "Dashboard doanh thu hóa đơn", periodText, 8);
    overview.getRow(4).values = ["Chỉ tiêu", "Giá trị (VND)", "Chỉ tiêu", "Giá trị", "Bộ lọc loại hình", filters.revenueTypes.map((item) => item.label).join(", ") || "Tất cả", "Bộ lọc loại hóa đơn", filters.invoiceTypes.map((item) => item.label).join(", ") || "Tất cả"];
    applyHeader(overview.getRow(4));
    overview.getRow(5).values = ["Doanh thu chưa thuế", toNumber(dashboard.summary?.revenueVnd), "Số hóa đơn đã xuất", toNumber(dashboard.summary?.invoiceCount), "Bộ phận đăng ký", filters.departments.map((item) => item.label).join(", ") || "Tất cả"];
    overview.getRow(6).values = ["Tiền thuế", toNumber(dashboard.summary?.taxVnd), "Hóa đơn chưa quy đổi", toNumber(dashboard.summary?.missingConvertedCount), "Dữ liệu", "Theo đúng bộ lọc tại thời điểm xuất"];
    overview.getRow(7).values = ["Tổng thanh toán", toNumber(dashboard.summary?.totalVnd)];
    [5, 6, 7].forEach((rowNumber) => {
        overview.getRow(rowNumber).eachCell((cell) => {
            cell.font = { name: "Arial", size: 11, color: { argb: "172B4D" }, bold: [1, 3].includes(cell.col) };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_BLUE } };
            cell.border = { bottom: { style: "thin", color: { argb: BORDER_COLOR } } };
        });
    });
    ["B5", "B6", "B7"].forEach((cell) => { overview.getCell(cell).numFmt = VND_FORMAT; overview.getCell(cell).alignment = { horizontal: "right" }; });
    overview.getCell("D5").numFmt = "#,##0";
    overview.getCell("D6").numFmt = "#,##0";
    [25, 21, 24, 16, 21, 42, 21, 42].forEach((width, index) => { overview.getColumn(index + 1).width = width; });

    const typeChartRows = typeRows.map((item) => ({ label: revenueTypeLabel(item.revenueType), value: toNumber(item.revenueVnd) }));
    const departmentNativeRows = departmentChartData.map((item) => ({ label: item.fullLabel || item.label, value: toNumber(item.revenueVnd) }));
    const chartSheet = workbook.addWorksheet("Biểu đồ", { views: [{ showGridLines: false, state: "frozen", ySplit: 3 }] });
    applyTitle(chartSheet, "Biểu đồ doanh thu hóa đơn", periodText, 21);
    chartSheet.getCell("Q4").value = "Loại hình doanh thu";
    chartSheet.getCell("R4").value = "Doanh thu (VND)";
    chartSheet.getCell("T4").value = "Bộ phận đăng ký";
    chartSheet.getCell("U4").value = "Doanh thu (VND)";
    applyHeader(chartSheet.getRow(4));
    typeChartRows.forEach((item, index) => {
        chartSheet.getCell(index + 5, 17).value = item.label;
        chartSheet.getCell(index + 5, 18).value = item.value;
    });
    departmentNativeRows.forEach((item, index) => {
        chartSheet.getCell(index + 5, 20).value = item.label;
        chartSheet.getCell(index + 5, 21).value = item.value;
    });
    applyDataRows(chartSheet, 5, Math.max(typeChartRows.length, departmentNativeRows.length) + 4, [18, 21]);
    for (let column = 1; column <= 15; column += 1) chartSheet.getColumn(column).width = 11;
    chartSheet.getColumn(16).width = 3;
    chartSheet.getColumn(17).width = 30;
    chartSheet.getColumn(18).width = 22;
    chartSheet.getColumn(19).width = 3;
    chartSheet.getColumn(20).width = 32;
    chartSheet.getColumn(21).width = 22;

    const byType = workbook.addWorksheet("Theo loại hình", { views: [{ showGridLines: false }] });
    applyTitle(byType, "Doanh thu theo loại hình", periodText, 6);
    addTable(byType, 4, ["Loại hình doanh thu", "Số hóa đơn", "Doanh thu chưa thuế (VND)", "Tiền thuế (VND)", "Tổng thanh toán (VND)", "Tỷ trọng"], typeRows.map((item) => [revenueTypeLabel(item.revenueType), toNumber(item.invoiceCount), toNumber(item.revenueVnd), toNumber(item.taxVnd), toNumber(item.totalVnd), toNumber(item.share)]), [32, 16, 27, 22, 27, 14], [2, 3, 4, 5]);
    for (let row = 5; row <= typeRows.length + 4; row += 1) byType.getCell(row, 6).numFmt = "0.0%";

    const byDepartment = workbook.addWorksheet("Theo bộ phận", { views: [{ showGridLines: false }] });
    applyTitle(byDepartment, "Doanh thu theo loại hình và bộ phận", periodText, 7);
    const departmentRows = typeRows.flatMap((type) => type.departments.map((department) => [revenueTypeLabel(type.revenueType), department.departmentName || "Chưa xác định", toNumber(department.invoiceCount), toNumber(department.revenueVnd), toNumber(department.taxVnd), toNumber(department.totalVnd)]));
    addTable(byDepartment, 4, ["Loại hình doanh thu", "Bộ phận đăng ký", "Số hóa đơn", "Doanh thu chưa thuế (VND)", "Tiền thuế (VND)", "Tổng thanh toán (VND)"], departmentRows, [28, 34, 16, 27, 22, 27], [3, 4, 5, 6]);

    const byCurrency = workbook.addWorksheet("Xuất khẩu theo tiền", { views: [{ showGridLines: false }] });
    applyTitle(byCurrency, "Doanh thu xuất khẩu theo loại tiền", periodText, 8);
    addTable(byCurrency, 4, ["Loại tiền", "Số hóa đơn", "Doanh thu nguyên tệ", "Thuế nguyên tệ", "Tổng nguyên tệ", "Doanh thu VND", "Thuế VND", "Tổng VND"], (dashboard.exportByCurrency || []).map((item) => [item.currencyCode, toNumber(item.invoiceCount), toNumber(item.revenueOriginal), toNumber(item.taxOriginal), toNumber(item.totalOriginal), toNumber(item.revenueVnd), toNumber(item.taxVnd), toNumber(item.totalVnd)]), [14, 16, 22, 20, 22, 22, 20, 22], [2, 3, 4, 5, 6, 7, 8]);

    const byCustomer = workbook.addWorksheet("Xuất khẩu theo KH", { views: [{ showGridLines: false }] });
    applyTitle(byCustomer, "Doanh thu xuất khẩu theo khách hàng", periodText, 7);
    addTable(byCustomer, 4, ["Khách hàng", "Mã số thuế", "Số hóa đơn", "Chi tiết nguyên tệ", "Doanh thu VND", "Thuế VND", "Tổng VND"], customerRows.map((customer) => [customer.customerName, customer.taxCode || "", toNumber(customer.invoiceCount), customer.currencies.map((currency) => `${currency.currencyCode}: ${toNumber(currency.totalOriginal).toLocaleString("vi-VN")}`).join(" | "), toNumber(customer.revenueVnd), toNumber(customer.taxVnd), toNumber(customer.totalVnd)]), [34, 18, 16, 48, 22, 20, 22], [3, 5, 6, 7]);

    const buffer = await workbook.xlsx.writeBuffer();
    return injectNativeCharts(buffer, typeChartRows, departmentNativeRows);
}

export async function exportRevenueDashboardExcel(args) {
    const periodFrom = args.dashboard.period?.dateFrom || args.filters.dateFrom;
    const periodTo = args.dashboard.period?.dateTo || args.filters.dateTo;
    const fileWithCharts = await buildRevenueDashboardExcel(args);
    triggerDownload(fileWithCharts, `dashboard-doanh-thu_${safeFilePart(periodFrom)}_${safeFilePart(periodTo)}.xlsx`);
}
