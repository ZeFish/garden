# Technical Observations & Limitations

This document tracks known technical limitations, architectural constraints, and areas requiring monitoring or future improvement in Standard Garden.

## Purpose

A centralized place to document:
- **Technical debt** that we're aware of but accept for now
- **Performance limitations** that might need addressing at scale
- **Architectural constraints** imposed by dependencies or platforms
- **Future improvement opportunities** worth revisiting

---

## Active Observations

### 1. Export Feature - Memory Efficiency (Garden Export)

**Date**: 2025-12-28  
**Component**: Export feature (`apps/web/src/actions/index.ts`)  
**Issue**: Memory inefficiency in large garden exports with attachments

**Description**:  
When exporting a garden with attachments, binary data undergoes a conversion chain:
```
ArrayBuffer → Array (for JSON) → Uint8Array (client-side)
```

This creates three copies of each attachment in memory temporarily:
1. Original `ArrayBuffer` from R2
2. `Array` representation for JSON serialization  
3. Final `Uint8Array` on client for ZIP generation

**Why This Exists**:  
Astro Actions only support JSON serialization for data transport between server and client. `ArrayBuffer` cannot be serialized to JSON, so we convert to arrays of numbers.

**Impact**:  
- **Typical gardens**: Negligible performance impact
- **Large gardens** (many/large attachments): Could cause memory pressure or browser crashes
- **Mitigation**: Users can export notes individually instead of full garden

**Future Considerations**:
- [ ] Add warning/prompt for large exports (e.g., >50MB total attachments)
- [ ] Implement chunked/streaming export for large gardens
- [ ] Consider alternative serialization (if Astro Actions adds binary support)
- [ ] Add size estimation before export

**Related Code**:
- Server: `/apps/web/src/actions/index.ts` (lines 463-479)
- Client: `/apps/web/src/lib/features/gate/modules/notes.js` (garden export handler)

**References**:
- PR #236 review comment: [#2649782093](https://github.com/ZeFish/Standard-Garden/pull/236#discussion_r2649782093)

---

## Resolved Observations

_(Items that were tracked but have been addressed)_

---

## How to Use This File

### When to Add an Observation

Add an entry when you:
1. Accept a technical limitation for pragmatic reasons
2. Identify performance constraints that might matter at scale
3. Find architectural constraints imposed by dependencies
4. Discover edge cases that are handled but worth monitoring

### When to Move to "Resolved"

Move an observation when:
1. The issue is fixed with a satisfactory solution
2. The architectural constraint is removed (e.g., dependency update)
3. Performance improvements eliminate the concern

### Template for New Observations

```markdown
### [Number]. [Title]

**Date**: YYYY-MM-DD  
**Component**: Path or feature name  
**Issue**: One-line summary

**Description**:  
Detailed explanation of the limitation or observation.

**Why This Exists**:  
Reason for accepting this limitation.

**Impact**:  
- Who/what is affected
- When it becomes a problem
- Current mitigation strategies

**Future Considerations**:
- [ ] Potential improvements
- [ ] Alternative approaches
- [ ] Monitoring metrics

**Related Code**:
- File paths and line numbers

**References**:
- PR/issue links
- Discussion threads
```

---

## Philosophy

This file follows Standard Garden's principle of **honest documentation**. We don't hide limitations—we track them openly and revisit when appropriate. A well-made tool acknowledges its boundaries.

> "Respect for the User means being honest about what the tool can and cannot do."

---

**Last Updated**: 2025-12-28  
**Maintainers**: Development team
