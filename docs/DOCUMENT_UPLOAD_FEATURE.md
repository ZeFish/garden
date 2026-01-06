# Document Upload Feature

## Overview

Standard Garden now accepts multiple document formats for upload, automatically converting them to clean Markdown. This feature allows users to drop various document types into the application and have them instantly converted and published as beautifully formatted notes.

## Supported Formats

### Text Formats
- **Markdown** (`.md`, `.markdown`) - Pass through unchanged
- **Plain Text** (`.txt`) - Pass through unchanged

### Document Formats
- **Microsoft Word** (`.docx`, `.doc`) - Converted to Markdown
- **HTML** (`.html`, `.htm`) - Converted to Markdown
- **Rich Text Format** (`.rtf`) - Basic text extraction
- **PDF** (`.pdf`) - Text extraction (formatting lost)

## How It Works

### Conversion Pipeline

1. **File Detection**: System detects the file type via MIME type and file extension
2. **Format Validation**: Ensures file is a supported document format
3. **Conversion**: Applies appropriate converter based on format
4. **Cleanup**: Strips non-content elements (scripts, styles, etc.)
5. **Note Creation**: Creates a note with converted Markdown content

### Conversion Details

#### DOCX → Markdown
- Uses `mammoth` library
- Preserves headings, bold, italic, lists
- Converts Word styles to Markdown equivalents
- Removes Word-specific formatting cruft

#### PDF → Text
- Uses `pdfjs-dist` library
- Extracts text content only
- Formatting and layout are lost
- Best for text-heavy documents

#### HTML → Markdown
- Uses `turndown` library
- Preserves semantic structure
- **Automatically removes**:
  - `<script>` tags (security)
  - `<style>` tags
  - `<iframe>` elements
  - Other potentially harmful content
- Converts links, images, lists, tables

#### RTF → Text
- Basic text extraction
- Strips RTF control codes
- Minimal formatting preservation

## Usage

### Drag and Drop

1. Open Standard Garden
2. Drag one or more supported documents onto the page
3. System automatically detects format and converts
4. New notes are created with converted content

**Behavior:**
- **Single document**: Redirects to the new note
- **Multiple documents**: Creates all notes and stays on current page

### File Picker (Future)

File input elements can use the same conversion utilities.

## Technical Implementation

### Core Module: `/shared/document-converter.js`

```javascript
import { convertDocumentToMarkdown, isSupportedDocument } from '../shared/document-converter.js';

// Check if file is supported
if (isSupportedDocument(file)) {
  // Convert to markdown
  const markdown = await convertDocumentToMarkdown(file);
  
  // Create note...
}
```

### API

#### `isSupportedDocument(file)`
Checks if a file is a supported document format.

**Parameters:**
- `file` (File): The file to check

**Returns:**
- `boolean`: True if supported

#### `convertDocumentToMarkdown(file)`
Converts a document to Markdown.

**Parameters:**
- `file` (File): The document to convert

**Returns:**
- `Promise<string>`: The converted Markdown content

**Throws:**
- Error if file is invalid or conversion fails

#### `extractDocumentTitle(markdown, filename)`
Extracts a title from converted content.

**Parameters:**
- `markdown` (string): The converted Markdown
- `filename` (string): Original filename (used as fallback)

**Returns:**
- `string`: Extracted or derived title

#### `getSupportedMimeTypes()`
Returns array of all supported MIME types.

#### `getSupportedExtensions()`
Returns array of all supported file extensions.

## Security Considerations

### XSS Prevention
- HTML conversion **automatically removes** all `<script>` tags
- Removes potentially dangerous elements (`<iframe>`, `<object>`, etc.)
- Uses `turndown` with safe defaults

### File Validation
- Validates MIME type AND file extension
- Rejects executables and binary formats
- Maximum file size enforced by upload system

### Content Sanitization
- All converted content is treated as Markdown
- The Press applies typography without executing code
- DOMPurify used for final rendering (existing security layer)

## Known Limitations

### PDF Conversion
- **Formatting lost**: PDFs with complex layouts lose structure
- **Images not extracted**: Only text content is preserved
- **Tables**: May not convert properly
- **Cloudflare Workers**: May have compatibility issues in edge environment

**Workaround**: For better PDF conversion, users should:
1. Export PDF to DOCX from their PDF reader
2. Upload the DOCX instead

### DOCX Conversion
- Complex Word features may not convert perfectly
- Custom styles may be simplified
- Embedded objects (charts, SmartArt) are not supported

### RTF Conversion
- Very basic text extraction only
- Most formatting is lost
- Better to convert RTF to DOCX first if formatting matters

## Dependencies

- `mammoth` (v1.11.0) - DOCX to Markdown conversion
- `pdfjs-dist` (latest) - PDF text extraction
- `turndown` (v7.2.2) - HTML to Markdown conversion

## Testing

### Unit Tests
Located in `/shared/__tests__/document-converter.spec.js`

Run tests:
```bash
npm run test:unit document-converter
```

### Manual Testing

1. Create test documents:
   - HTML file with scripts (verify script removal)
   - DOCX with headings and lists
   - PDF with plain text
   - Markdown file (verify pass-through)

2. Drop files into Standard Garden

3. Verify:
   - Conversion is accurate
   - Scripts are removed from HTML
   - Title is extracted correctly
   - Note is created successfully

## Future Enhancements

### Additional Formats
- **ODT** (OpenDocument Text) - Would require additional library
- **Pages** (Apple Pages) - Difficult to support
- **EPUB** - Could extract as chapters

### Improved PDF Handling
- Extract images from PDFs
- Preserve basic layout (columns, sections)
- OCR for scanned PDFs (requires external service)

### Batch Processing UI
- Progress indicator for multiple files
- Preview before creating notes
- Edit extracted titles before publishing

### Format-Specific Options
- DOCX: Choose which styles to preserve
- HTML: Custom tag filtering rules
- PDF: Page range selection

## Troubleshooting

### "Unsupported file format" error
- Check file extension matches content
- Ensure file is not corrupted
- Try saving in a different format

### PDF conversion fails
- PDF may be encrypted or password-protected
- Try copying text and pasting as plain text
- Convert to DOCX using Adobe/Preview

### HTML has weird formatting
- Source HTML may have inline styles
- Try "Save as Plain Text" first
- Use Reader View in browser, then save as HTML

## References

- [Mammoth.js Documentation](https://github.com/mwilliamson/mammoth.js)
- [PDF.js Documentation](https://mozilla.github.io/pdf.js/)
- [Turndown Documentation](https://github.com/mixmark-io/turndown)
- [The Press Typography Engine](/apps/web/src/features/press/README.md)
