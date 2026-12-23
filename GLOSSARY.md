# Downloader

A web app for finding and downloading Entities from an archive through its RO-Crate API.

## Collections

**Sub-collection**:
A collection inside another collection, at any depth. Ticking a collection includes its sub-collections.
_Avoid_: child collection, nested collection

## Search

**Capabilities**:
What an archive's API declares it supports, including its Facets and Sorts.

**Facet**:
A field the search results can be narrowed by, with the label the archive gives it.
_Avoid_: aggregation, category

**Facet value**:
One value of a Facet in a search response. Its name is what a Filter sends; its label, when it has one, is what users see.
_Avoid_: bucket

**Filter**:
A set of selected Facet values that narrows a search.

**Sort**:
A field the archive can order search results by, ascending or descending, besides relevance.

## Links

**Linked Entity**:
The one collection or object a link of the form `/?id=<entity id>` opens the browser at, shown on its own and kept through sign-in.
_Avoid_: return id, single entity

## Files

**Archival file**:
A file whose media type this deployment blocks from download, shown with an "archival" badge. The same format can be archival at one archive and not at another.
_Avoid_: quality tier, master
