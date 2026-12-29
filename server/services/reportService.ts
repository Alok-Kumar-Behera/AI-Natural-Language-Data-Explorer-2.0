
import PDFDocument from 'pdfkit';
import type { AnalysisSession, ReportItem } from '../../src/types/analytics';
import { formatNumber } from '../../src/utils/previewAnalytics';

const COLORS = {
  navy: '#0F172A',
  blue: '#2563EB',
  blueLight: '#EFF6FF',
  text: '#334155',
  muted: '#64748B',
  border: '#E2E8F0',
  background: '#F8FAFC',
  white: '#FFFFFF',
  green: '#047857',
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const LEFT = 48;
const RIGHT = 547;
const CONTENT_WIDTH = RIGHT - LEFT;
const BOTTOM = 770;

export async function generateReportPdfBuffer(
  report: ReportItem,
  session: AnalysisSession,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: {
        top: 65,
        bottom: 65,
        left: LEFT,
        right: PAGE_WIDTH - RIGHT,
      },
      bufferPages: true,
      autoFirstPage: true,
    });

    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // --------------------------------------------------
    // SPACE MANAGEMENT
    // --------------------------------------------------

    const ensureSpace = (height: number) => {
      if (doc.y + height > BOTTOM) {
        doc.addPage();
      }
    };

    // --------------------------------------------------
    // REUSABLE HEADING
    // --------------------------------------------------

    const addHeading = (heading: string) => {
      ensureSpace(42);

      doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor(COLORS.navy)
        .text(heading, LEFT, doc.y);

      doc.moveDown(0.35);

      doc
        .moveTo(LEFT, doc.y)
        .lineTo(RIGHT, doc.y)
        .lineWidth(0.7)
        .strokeColor(COLORS.border)
        .stroke();

      doc.moveDown(0.6);
    };

    // --------------------------------------------------
    // REUSABLE PARAGRAPH
    // --------------------------------------------------

    const addParagraph = (
      content: string,
      fontSize = 9.5,
      color = COLORS.text,
    ) => {
      if (!content) return;

      doc.font('Helvetica').fontSize(fontSize);

      const options = {
        width: CONTENT_WIDTH,
        lineGap: 3,
        align: 'left' as const,
      };

      const height = doc.heightOfString(content, options) + 5;

      ensureSpace(height + 5);

      doc
        .fillColor(color)
        .text(content, LEFT, doc.y, options);

      doc.moveDown(0.4);
    };

    // --------------------------------------------------
    // REUSABLE NOTES SECTION
    // --------------------------------------------------

    const addNotesSection = (
      heading: string,
      body: string,
    ) => {
      if (!body) return;

      doc.font('Helvetica').fontSize(9.5);

      const bodyHeight = doc.heightOfString(body, {
        width: CONTENT_WIDTH,
        lineGap: 3,
      });

      ensureSpace(20 + bodyHeight + 16);

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.navy)
        .text(heading, LEFT, doc.y);

      doc.moveDown(0.25);

      addParagraph(body, 9.5);
    };

    // --------------------------------------------------
    // REPORT HEADER
    // --------------------------------------------------

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLORS.blue)
      .text('AI NATURAL-LANGUAGE DATA EXPLORER 2.0');

    doc.moveDown(0.5);

    doc
      .font('Helvetica-Bold')
      .fontSize(23)
      .fillColor(COLORS.navy)
      .text(report.title || session.question, {
        width: CONTENT_WIDTH,
        lineGap: 3,
      });

    doc.moveDown(0.6);

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(COLORS.muted)
      .text(`Dataset: ${session.datasetName}`);

    doc.text(
      `Generated: ${new Date(session.createdAt).toLocaleString()}`,
    );

    doc.text(`AI Provider: ${session.provider}`);

    doc.moveDown(0.8);

    doc
      .moveTo(LEFT, doc.y)
      .lineTo(RIGHT, doc.y)
      .lineWidth(1.2)
      .strokeColor(COLORS.blue)
      .stroke();

    doc.moveDown(1);

    // --------------------------------------------------
    // ANALYTICAL QUESTION
    // --------------------------------------------------

    addHeading('Analytical Question');

    addParagraph(
      session.question,
      10.5,
      COLORS.navy,
    );

    // --------------------------------------------------
    // EXECUTIVE SUMMARY
    // --------------------------------------------------

    addHeading('Executive Summary');

    addParagraph(
      session.answerSummary,
      10,
      COLORS.text,
    );

    // --------------------------------------------------
    // CALCULATED FACTS
    // --------------------------------------------------

    if (session.facts.length > 0) {
      addHeading('Calculated Facts — Verified From Dataset');

      const gap = 10;
      const columns = 2;
      const cardWidth = (CONTENT_WIDTH - gap) / columns;

      for (
        let i = 0;
        i < session.facts.length;
        i += columns
      ) {
        const rowFacts = session.facts.slice(
          i,
          i + columns,
        );

        ensureSpace(65);

        const startY = doc.y;

        rowFacts.forEach((fact, index) => {
          const x = LEFT + index * (cardWidth + gap);

          doc
            .roundedRect(
              x,
              startY,
              cardWidth,
              54,
              6,
            )
            .fillAndStroke(
              COLORS.background,
              COLORS.border,
            );

          doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor(COLORS.muted)
            .text(
              fact.label,
              x + 10,
              startY + 9,
              {
                width: cardWidth - 20,
              },
            );

          doc
            .font('Helvetica-Bold')
            .fontSize(11)
            .fillColor(COLORS.navy)
            .text(
              fact.value,
              x + 10,
              startY + 25,
              {
                width: cardWidth - 20,
                height: 24,
                ellipsis: true,
              },
            );
        });

        doc.y = startY + 65;
      }
    }

    // --------------------------------------------------
    // DATA VISUALIZATION
    // --------------------------------------------------

    if (session.chart?.data?.length > 0) {
      addHeading('Data Visualization');

      addParagraph(
        session.chart.title,
        11,
        COLORS.navy,
      );

      if (session.chart.subtitle) {
        addParagraph(
          session.chart.subtitle,
          8.5,
          COLORS.muted,
        );
      }

      const chartRows = session.chart.data.slice(0, 15);

      const values = chartRows.map((row) =>
        Number(row[session.chart.yKey] ?? 0),
      );

      const maxValue = Math.max(
        ...values.map(Math.abs),
        1,
      );

      const labelWidth = 145;
      const valueWidth = 75;
      const barStart = LEFT + labelWidth + 10;

      const barAreaWidth =
        CONTENT_WIDTH -
        labelWidth -
        valueWidth -
        20;

      chartRows.forEach((row) => {
        ensureSpace(28);

        const label = String(
          row[session.chart.xKey] ?? row.name ?? '',
        );

        const value = Number(
          row[session.chart.yKey] ?? 0,
        );

        const formattedValue = formatNumber(
          value,
          session.chart.valuePrefix,
          session.chart.valueSuffix,
        );

        const y = doc.y;

        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor(COLORS.text)
          .text(
            label,
            LEFT,
            y + 2,
            {
              width: labelWidth,
              ellipsis: true,
            },
          );

        const barWidth = Math.max(
          2,
          (Math.abs(value) / maxValue) * barAreaWidth,
        );

        doc
          .roundedRect(
            barStart,
            y + 3,
            barWidth,
            10,
            3,
          )
          .fill(COLORS.blue);

        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor(COLORS.navy)
          .text(
            formattedValue,
            RIGHT - valueWidth,
            y + 2,
            {
              width: valueWidth,
              align: 'right',
            },
          );

        doc.y = y + 25;
      });

      doc.moveDown(0.5);
    }

    // --------------------------------------------------
    // ANALYSIS TABLE
    // --------------------------------------------------

    if (
      session.table?.columns?.length &&
      session.table.rows?.length
    ) {
      addHeading('Detailed Analytical Data');

      const columns = session.table.columns;

      const columnWidth =
        CONTENT_WIDTH / columns.length;

      const drawTableHeader = () => {
        ensureSpace(35);

        const y = doc.y;

        doc
          .rect(
            LEFT,
            y,
            CONTENT_WIDTH,
            28,
          )
          .fill(COLORS.blueLight);

        columns.forEach((column, index) => {
          doc
            .font('Helvetica-Bold')
            .fontSize(7.5)
            .fillColor(COLORS.navy)
            .text(
              column,
              LEFT + index * columnWidth + 4,
              y + 8,
              {
                width: columnWidth - 8,
                height: 16,
                ellipsis: true,
              },
            );
        });

        doc.y = y + 30;
      };

      drawTableHeader();

      session.table.rows
        .slice(0, 100)
        .forEach((row, rowIndex) => {
          ensureSpace(25);

          const y = doc.y;

          if (rowIndex % 2 === 0) {
            doc
              .rect(
                LEFT,
                y,
                CONTENT_WIDTH,
                22,
              )
              .fill(COLORS.background);
          }

          columns.forEach((column, index) => {
            const value = row[column];

            doc
              .font('Helvetica')
              .fontSize(7.5)
              .fillColor(COLORS.text)
              .text(
                value === null || value === undefined
                  ? '—'
                  : String(value),
                LEFT + index * columnWidth + 4,
                y + 6,
                {
                  width: columnWidth - 8,
                  height: 13,
                  ellipsis: true,
                },
              );
          });

          doc.y = y + 23;
        });

      if (session.table.rows.length > 100) {
        doc.moveDown(0.4);

        addParagraph(
          `Showing 100 of ${session.table.rows.length} records in this report.`,
          8,
          COLORS.muted,
        );
      }

      doc.moveDown(0.5);
    }

    // --------------------------------------------------
    // ANALYTICAL NOTES
    // --------------------------------------------------

    addHeading('Analytical Notes & Interpretation');

    addNotesSection(
      'What This Analysis Represents',
      session.notes.whatItRepresents,
    );

    if (session.notes.keyObservations.length > 0) {
      ensureSpace(35);

      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.navy)
        .text('Important Observations');

      doc.moveDown(0.3);

      session.notes.keyObservations.forEach(
        (observation) => {
          addParagraph(
            `•  ${observation}`,
            9,
          );
        },
      );
    }

    addNotesSection(
      'Range Extremes',
      `Highest: ${session.notes.highestValue} | Lowest: ${session.notes.lowestValue}`,
    );

    addNotesSection(
      'Significant Trends',
      session.notes.significantTrends,
    );

    addNotesSection(
      'Unusual Patterns',
      session.notes.unusualPatterns,
    );

    addNotesSection(
      'Business Implications',
      session.notes.businessImplications,
    );

    addNotesSection(
      'Conclusion',
      session.notes.conclusion,
    );

    // --------------------------------------------------
    // PAGE HEADERS AND FOOTERS
    // --------------------------------------------------

    const pageRange = doc.bufferedPageRange();

    for (let i = 0; i < pageRange.count; i++) {
      doc.switchToPage(pageRange.start + i);

      // Temporarily lower the bottom margin so
      // footer text does not trigger another page.
      const originalBottomMargin =
        doc.page.margins.bottom;

      doc.page.margins.bottom = 20;

      doc.save();

      if (i > 0) {
        doc
          .font('Helvetica')
          .fontSize(7.5)
          .fillColor(COLORS.muted)
          .text(
            'AI NATURAL-LANGUAGE DATA EXPLORER 2.0',
            LEFT,
            30,
            {
              width: CONTENT_WIDTH,
              align: 'left',
              lineBreak: false,
            },
          );
      }

      doc
        .moveTo(LEFT, PAGE_HEIGHT - 43)
        .lineTo(RIGHT, PAGE_HEIGHT - 43)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor(COLORS.muted)
        .text(
          'Confidential Analytical Report',
          LEFT,
          PAGE_HEIGHT - 32,
          {
            width: CONTENT_WIDTH / 2,
            align: 'left',
            lineBreak: false,
          },
        );

      doc.text(
        `Page ${i + 1} of ${pageRange.count}`,
        RIGHT - 120,
        PAGE_HEIGHT - 32,
        {
          width: 120,
          align: 'right',
          lineBreak: false,
        },
      );

      doc.restore();

      doc.page.margins.bottom =
        originalBottomMargin;
    }

    // --------------------------------------------------
    // FINISH PDF
    // --------------------------------------------------

    doc.end();
  });
}
